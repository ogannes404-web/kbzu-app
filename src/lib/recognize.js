/**
 * Распознавание еды.
 *
 * Два пути с одинаковым результатом на выходе:
 *   · текст — разбирается локально, мгновенно и бесплатно (parse.js);
 *   · фото  — уходит на сервер-прокси, который обращается к модели через OpenRouter.
 *
 * Ключ модели живёт только на сервере. Во фронтенде его нет и быть не может:
 * бандл открыт любому, кто откроет вкладку разработчика.
 */

import { parseMeal } from './parse.js';
import { tg } from './tg.js';

/** Адрес прокси. Локально — vite-прокси на /api, на проде задаётся при сборке. */
const PROXY_URL = import.meta.env?.VITE_PROXY_URL ?? '/api';

/** Максимальная сторона фото перед отправкой. Больше — только дороже, точнее не станет. */
const MAX_IMAGE_SIDE = 768;
const JPEG_QUALITY = 0.82;

export class RecognitionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RecognitionError';
    this.code = code;
  }
}

/** Текст разбираем сами — никаких сетевых запросов и затрат. */
export function recognizeText(text) {
  const { items, unmatched } = parseMeal(text);
  return { items, unmatched, source: 'local' };
}

/**
 * Второй слой разбора: то, что не узнал локальный парсер, отправляем модели.
 *
 * Вызывается только по явному действию пользователя и только для непонятого куска —
 * не для всей фразы. Каждый такой запрос стоит денег, поэтому автоматически
 * его дёргать нельзя: человек сам решает, нужно ли.
 */
export async function parseTextWithAI(text, { signal } = {}) {
  let response;
  try {
    response = await fetch(`${PROXY_URL}/parse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Init-Data': tg.initData ?? '',
      },
      body: JSON.stringify({ text }),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new RecognitionError('network', 'Сервер разбора недоступен');
  }

  if (response.status === 401) throw new RecognitionError('auth', 'Не удалось подтвердить, что запрос из Telegram');
  if (response.status === 429) throw new RecognitionError('rate', 'Слишком много запросов подряд');
  if (response.status === 503) throw new RecognitionError('unconfigured', 'Разбор через ИИ не настроен');
  if (!response.ok) throw new RecognitionError('server', `Сервер ответил ошибкой ${response.status}`);

  const data = await response.json();
  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw new RecognitionError('empty', 'Не удалось разобрать описание');
  }

  return { items: data.items, source: 'ai' };
}

/**
 * Ужимает фото перед отправкой.
 *
 * Снимок с телефона — это 3–4 тысячи пикселей по стороне и несколько мегабайт.
 * Модель всё равно видит его в уменьшенном виде, а стоимость запроса растёт
 * пропорционально размеру, поэтому ужимаем на клиенте.
 */
export async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));

  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  return { dataUrl, width, height, bytes: Math.round((dataUrl.length * 3) / 4) };
}

/** Сторона миниатюры для списка дневника. */
const THUMB_SIDE = 96;

/**
 * Квадратная миниатюра для карточки в «Истории».
 *
 * Хранить в дневнике объектную ссылку нельзя — она умирает при перезагрузке,
 * а полноразмерное фото в base64 весит около двухсот килобайт и переполнит
 * localStorage через пару десятков снимков. Миниатюра занимает ~4 КБ.
 *
 * Кадрируем по центру: в списке ячейка квадратная, и растянутое фото выглядит
 * хуже, чем обрезанное.
 */
export async function makeThumbnail(file, side = THUMB_SIDE) {
  if (!file) return null;

  const bitmap = await createImageBitmap(file);
  const source = Math.min(bitmap.width, bitmap.height);
  const offsetX = (bitmap.width - source) / 2;
  const offsetY = (bitmap.height - source) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;

  const context = canvas.getContext('2d');
  context.drawImage(bitmap, offsetX, offsetY, source, source, 0, 0, side, side);
  bitmap.close?.();

  return canvas.toDataURL('image/jpeg', 0.7);
}

/**
 * Распознавание блюда по фотографии.
 *
 * Возвращает такие же позиции, как текстовый разбор, чтобы экран подтверждения
 * был общим. Всегда отдаёт `confidence` — оценка по фото принципиально
 * приблизительная, и интерфейс обязан это показывать, а не выдавать за точность.
 */
export async function recognizePhoto(file, { signal } = {}) {
  const { dataUrl } = await compressImage(file);

  let response;
  try {
    response = await fetch(`${PROXY_URL}/recognize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Подпись Telegram: сервер по ней проверяет, что запрос пришёл
        // от реального пользователя мини-аппа, а не от чужого скрипта.
        'X-Telegram-Init-Data': tg.initData ?? '',
      },
      body: JSON.stringify({ image: dataUrl }),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new RecognitionError('network', 'Сервер распознавания недоступен');
  }

  if (response.status === 401) throw new RecognitionError('auth', 'Не удалось подтвердить, что запрос из Telegram');
  if (response.status === 402) throw new RecognitionError('quota', 'Закончился баланс на распознавание');
  if (response.status === 503) throw new RecognitionError('unconfigured', 'Распознавание ещё не настроено');
  if (!response.ok) throw new RecognitionError('server', `Сервер ответил ошибкой ${response.status}`);

  const data = await response.json();

  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw new RecognitionError('empty', 'На фото не видно еды');
  }

  return { items: data.items, unmatched: [], source: 'photo', confidence: data.confidence ?? 0.7 };
}

/**
 * Проверка доступности прокси — чтобы экран фото честно сказал, что не готов.
 *
 * Результат кэшируется на минуту, а параллельные вызовы разделяют один запрос.
 * Без этого каждое открытие экрана фото слало проверку заново, а в режиме
 * разработки — сразу две подряд, потому что React монтирует эффекты дважды.
 * Настройки сервера меняются раз в месяц, спрашивать о них на каждый чих незачем.
 */
const HEALTH_TTL_MS = 60_000;
let healthCache = null;
let healthPending = null;

export async function checkRecognitionAvailable({ force = false } = {}) {
  if (!force && healthCache && Date.now() - healthCache.at < HEALTH_TTL_MS) {
    return healthCache.value;
  }
  if (!force && healthPending) return healthPending;

  healthPending = (async () => {
    try {
      const response = await fetch(`${PROXY_URL}/health`, { method: 'GET' });
      if (!response.ok) return { available: false, reason: 'server' };
      const data = await response.json();
      return { available: Boolean(data.ready), reason: data.reason ?? null };
    } catch {
      return { available: false, reason: 'network' };
    }
  })();

  try {
    const value = await healthPending;
    // Недоступность не кэшируем: сервер могли только что поднять,
    // и человек не должен ждать минуту, чтобы приложение это заметило.
    if (value.available) healthCache = { at: Date.now(), value };
    return value;
  } finally {
    healthPending = null;
  }
}
