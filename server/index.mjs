/**
 * Прокси между мини-аппом и моделями.
 *
 * Существует ради двух вещей:
 *   1. Ключи остаются на сервере. Во фронтенде их держать нельзя — бандл открыт всем.
 *   2. Запросы проверяются по подписи Telegram, иначе платным API сможет
 *      пользоваться любой, кто узнает адрес.
 *
 * Написан на встроенных модулях Node без зависимостей: меньше кода — меньше
 * поверхности для проблем, и разворачивается где угодно без npm install.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyInitData } from './telegram.mjs';
import { parseTextWithAI, recognizePhotoWithAI } from './providers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Простейший разбор .env: без зависимостей, поддерживает комментарии и пустые строки. */
function loadEnv() {
  const file = path.join(here, '.env');
  if (!fs.existsSync(file)) return;

  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

const config = {
  port: Number(process.env.PORT) || 8787,
  // Всё через OpenRouter: один ключ на обе задачи, модели — строкой в настройках.
  openrouterKey: process.env.OPENROUTER_API_KEY || '',
  textModel: process.env.OPENROUTER_TEXT_MODEL || 'deepseek/deepseek-v4-flash',
  visionModel: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-3.5-flash-lite',
  botToken: process.env.TELEGRAM_BOT_TOKEN || '',
  allowUnsigned: process.env.ALLOW_UNSIGNED === '1',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
};

/** Ограничение частоты: защита от того, что кто-то будет жечь баланс в цикле. */
const RATE_LIMIT = { windowMs: 60_000, maxRequests: 20 };
const hits = new Map();

function rateLimited(key) {
  const now = Date.now();
  const record = hits.get(key) ?? { count: 0, resetAt: now + RATE_LIMIT.windowMs };

  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + RATE_LIMIT.windowMs;
  }

  record.count += 1;
  hits.set(key, record);

  // Чистим старые записи, чтобы Map не рос бесконечно.
  if (hits.size > 1000) {
    for (const [id, entry] of hits) if (now > entry.resetAt) hits.delete(id);
  }

  return record.count > RATE_LIMIT.maxRequests;
}

function sendJson(res, status, body, origin) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Telegram-Init-Data';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}

function resolveOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return null;
  if (config.allowedOrigins.length === 0) return origin;
  return config.allowedOrigins.includes(origin) ? origin : null;
}

/** Тело запроса с ограничением размера: фото приходит base64 и может быть большим. */
function readBody(req, limitBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(Object.assign(new Error('Тело запроса слишком большое'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(Object.assign(new Error('Тело запроса не является JSON'), { status: 400 }));
      }
    });

    req.on('error', reject);
  });
}

/** Каталог собранного приложения. Появляется после `npm run build`. */
const STATIC_DIR = path.join(here, '..', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/**
 * Отдаёт файл из собранного приложения.
 *
 * Возвращает true, если ответ отправлен. Файлы с хешем в имени кешируются
 * навсегда — их имя меняется при каждой сборке. index.html не кешируется
 * никогда, иначе после обновления браузер продолжит открывать старую версию.
 */
async function serveStatic(req, res, pathname) {
  if (!fs.existsSync(STATIC_DIR)) return false;

  const decoded = decodeURIComponent(pathname);
  // Защита от выхода за пределы каталога: «../../etc/passwd» не должен работать.
  const candidate = path.normalize(path.join(STATIC_DIR, decoded));
  if (!candidate.startsWith(STATIC_DIR)) {
    sendJson(res, 403, { error: 'Доступ запрещён' });
    return true;
  }

  let file = candidate;
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // Любой неизвестный путь — это маршрут приложения, отдаём точку входа.
    file = path.join(STATIC_DIR, 'index.html');
    if (!fs.existsSync(file)) return false;
  }

  const ext = path.extname(file).toLowerCase();
  const isEntry = path.basename(file) === 'index.html';

  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': isEntry ? 'no-cache' : 'public, max-age=31536000, immutable',
  });

  fs.createReadStream(file).pipe(res);
  return true;
}

/** Кто отправил запрос. Без валидной подписи дальше пускаем только в режиме разработки. */
function authenticate(req) {
  const initData = req.headers['x-telegram-init-data'];

  if (config.botToken) {
    const result = verifyInitData(initData, config.botToken);
    if (result.ok) return { ok: true, id: `tg:${result.user?.id ?? 'unknown'}` };
    if (!config.allowUnsigned) return { ok: false, reason: result.reason };
  }

  if (config.allowUnsigned) {
    return { ok: true, id: `dev:${req.socket.remoteAddress}` };
  }

  return { ok: false, reason: 'на сервере не задан TELEGRAM_BOT_TOKEN' };
}

const server = http.createServer(async (req, res) => {
  const origin = resolveOrigin(req);
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {}, origin);
    return;
  }

  // Состояние сервера: фронтенд по нему решает, показывать ли кнопку фото.
  if (url.pathname === '/health' || url.pathname === '/api/health') {
    sendJson(
      res,
      200,
      {
        ready: Boolean(config.openrouterKey),
        text: Boolean(config.openrouterKey),
        vision: Boolean(config.openrouterKey),
        reason: config.openrouterKey ? null : 'нет ключа OpenRouter',
        signatureCheck: Boolean(config.botToken),
      },
      origin,
    );
    return;
  }

  /*
   * Раздача собранного приложения.
   *
   * Тот же процесс отдаёт и статику, и API. Отдельный веб-сервер здесь был бы
   * лишней деталью: одна служба — один порт, один сертификат, один перезапуск.
   * Неизвестные пути отдают index.html, потому что маршрутизация живёт в браузере.
   */
  if (req.method === 'GET') {
    const served = await serveStatic(req, res, url.pathname);
    if (served) return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 404, { error: 'Не найдено' }, origin);
    return;
  }

  const auth = authenticate(req);
  if (!auth.ok) {
    sendJson(res, 401, { error: auth.reason }, origin);
    return;
  }

  if (rateLimited(auth.id)) {
    sendJson(res, 429, { error: 'Слишком много запросов, попробуйте через минуту' }, origin);
    return;
  }

  try {
    const body = await readBody(req);

    if (url.pathname === '/parse' || url.pathname === '/api/parse') {
      const text = String(body.text ?? '').trim();
      if (text === '') {
        sendJson(res, 400, { error: 'Пустой текст' }, origin);
        return;
      }
      const result = await parseTextWithAI(text, config);
      console.log(`[parse] ${auth.id} «${text.slice(0, 40)}» → ${result.items.length} поз.`);
      sendJson(res, 200, result, origin);
      return;
    }

    if (url.pathname === '/recognize' || url.pathname === '/api/recognize') {
      const image = String(body.image ?? '');
      if (!image.startsWith('data:image/')) {
        sendJson(res, 400, { error: 'Ожидается изображение в формате data URL' }, origin);
        return;
      }
      const result = await recognizePhotoWithAI(image, config);
      console.log(`[recognize] ${auth.id} → ${result.items.length} поз.`);
      sendJson(res, 200, result, origin);
      return;
    }

    sendJson(res, 404, { error: 'Не найдено' }, origin);
  } catch (error) {
    const status = error.code === 'unconfigured' ? 503 : error.status ?? 502;
    console.error(`[ошибка ${status}]`, error.message);
    sendJson(res, status, { error: error.message }, origin);
  }
});

server.listen(config.port, () => {
  console.log(`Прокси KBZU слушает http://localhost:${config.port}`);
  console.log(`  разбор текста : ${config.openrouterKey ? `да (${config.textModel})` : 'нет ключа'}`);
  console.log(`  фото          : ${config.openrouterKey ? `да (${config.visionModel})` : 'нет ключа'}`);
  console.log(`  подпись TG    : ${config.botToken ? 'проверяется' : `не проверяется${config.allowUnsigned ? ' (режим разработки)' : ''}`}`);
});
