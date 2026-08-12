/**
 * Проверка подписи initData из Telegram Mini App.
 *
 * Зачем: за прокси стоит платный API. Без проверки любой человек, узнав адрес
 * сервера, сможет гонять запросы за ваш счёт. Подпись доказывает, что запрос
 * пришёл из настоящего клиента Telegram от настоящего пользователя.
 *
 * Алгоритм описан в документации Telegram: строка проверки собирается из всех
 * полей кроме hash, отсортированных по алфавиту; секрет — HMAC-SHA256 от токена
 * бота с ключом "WebAppData".
 */

import crypto from 'node:crypto';

/** Максимальный возраст подписи. Старые initData не принимаем — это защита от повторов. */
const MAX_AGE_SECONDS = 24 * 60 * 60;

export function verifyInitData(initData, botToken, { maxAgeSeconds = MAX_AGE_SECONDS } = {}) {
  if (!initData || typeof initData !== 'string') {
    return { ok: false, reason: 'нет initData' };
  }
  if (!botToken) {
    return { ok: false, reason: 'на сервере не задан TELEGRAM_BOT_TOKEN' };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return { ok: false, reason: 'в initData нет подписи' };

  params.delete('hash');

  const checkString = [...params.entries()]
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex');

  // Сравнение постоянного времени: обычное === утекает информацию о том,
  // сколько первых байт совпало, и позволяет подобрать подпись побайтово.
  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(hash, 'hex');
  if (expectedBuffer.length !== actualBuffer.length) return { ok: false, reason: 'подпись не совпала' };
  if (!crypto.timingSafeEqual(expectedBuffer, actualBuffer)) return { ok: false, reason: 'подпись не совпала' };

  const authDate = Number(params.get('auth_date'));
  if (Number.isFinite(authDate)) {
    const age = Math.floor(Date.now() / 1000) - authDate;
    if (age > maxAgeSeconds) return { ok: false, reason: 'подпись устарела' };
  }

  let user = null;
  try {
    user = JSON.parse(params.get('user') ?? 'null');
  } catch {
    user = null;
  }

  return { ok: true, user };
}
