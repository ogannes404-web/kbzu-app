/**
 * Обращения к моделям.
 *
 * Всё идёт через OpenRouter — один ключ, один счёт, один формат запроса.
 * Разные задачи решают разные модели, и переключаются они строкой в настройках:
 *   · текст — DeepSeek V4 Flash: дёшево и хорошо понимает русский;
 *   · фото  — Gemini Flash Lite: принимает изображения, вдесятеро дешевле
 *     фронтирных моделей при сопоставимом качестве на задаче «что на тарелке».
 *
 * Раньше DeepSeek вызывался напрямую своим ключом. Отказались осознанно:
 * цена модели через OpenRouter та же, зато секрет один вместо двух, счёт общий,
 * а смена модели не требует заводить новый аккаунт.
 */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

const TIMEOUT_MS = 30_000;

/**
 * Инструкция модели.
 *
 * Главное требование: не выдумывать. Пустой список лучше правдоподобной ерунды —
 * пользователь скорее простит «не понял», чем молча записанные не те калории.
 */
const SYSTEM_PROMPT = `Ты — помощник по подсчёту КБЖУ. Разбираешь описание еды и оцениваешь пищевую ценность.

Отвечай ТОЛЬКО валидным JSON, без markdown, без пояснений:
{"items":[{"name":"Название блюда","grams":250,"calories":320,"protein":18,"fat":12,"carbs":34,"quality":7,"confidence":0.8}]}

Правила:
- name — короткое название на русском, как сказал пользователь
- grams — вес порции. Если не указан, оцени по типичной порции блюда
- calories, protein, fat, carbs — на всю порцию, не на 100 г, целые числа
- quality — полезность от 0 до 10: овощи и крупы 9-10, мясо и молочка 5-8, фастфуд и сладкое 0-3
- confidence — насколько ты уверен в оценке, от 0 до 1
- Составное блюдо описывай одной позицией, не разбирай на ингредиенты
- Если еды в описании нет или непонятно, что это — верни {"items":[]}
- Ничего не выдумывай: лучше пустой список, чем догадка`;

const PHOTO_PROMPT = `Определи, что за еда на фотографии, и оцени её пищевую ценность.

Отвечай ТОЛЬКО валидным JSON в том же формате.
Оцени вес порции по виду посуды и пропорциям.
confidence ставь честно: по фото не видно масла, жирности и точного веса, поэтому выше 0.8 почти не бывает.
Если на фото нет еды — верни {"items":[]}`;

async function callModel({ url, apiKey, model, messages, extraHeaders = {} }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2,
        // Щедрый лимит не случайно: DeepSeek V4 — рассуждающая модель, и внутренние
        // размышления списываются из этого же бюджета. При max_tokens 800 весь лимит
        // уходил на reasoning, а сам JSON модель выдать уже не успевала.
        max_tokens: 3000,
        // Просим строгий JSON на уровне API, а не только в инструкции:
        // так модель не сможет обернуть ответ в ```json.
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    });

    const text = await response.text();

    if (!response.ok) {
      const error = new Error(`Провайдер ответил ${response.status}: ${text.slice(0, 300)}`);
      error.status = response.status;
      throw error;
    }

    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

/** Достаёт список позиций из ответа модели и приводит числа в порядок. */
function extractItems(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) return [];

  let parsed;
  try {
    parsed = typeof content === 'string' ? JSON.parse(content) : content;
  } catch {
    return [];
  }

  const items = Array.isArray(parsed?.items) ? parsed.items : [];

  return items
    .map((item, index) => ({
      id: `ai-${Date.now()}-${index}`,
      name: String(item?.name ?? '').trim().slice(0, 60),
      grams: clampNumber(item?.grams, 1, 5000, 100),
      calories: clampNumber(item?.calories, 0, 10_000, 0),
      protein: clampNumber(item?.protein, 0, 1000, 0),
      fat: clampNumber(item?.fat, 0, 1000, 0),
      carbs: clampNumber(item?.carbs, 0, 1000, 0),
      quality: clampNumber(item?.quality, 0, 10, 5),
      confidence: clampNumber(item?.confidence, 0, 1, 0.6, false),
      emoji: '🍽️',
      source: 'ai',
    }))
    // Позиция без названия или с нулевой калорийностью бесполезна в дневнике.
    .filter((item) => item.name !== '' && item.calories > 0);
}

function clampNumber(value, min, max, fallback, round = true) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  const clamped = Math.min(Math.max(number, min), max);
  return round ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

/** Общие заголовки OpenRouter: он просит представиться, чтобы считать статистику. */
const OPENROUTER_HEADERS = {
  'HTTP-Referer': 'https://kbzu.app',
  'X-Title': 'KBZU',
};

/** Разбор текстового описания. Вызывается, только если локальный парсер не справился. */
export async function parseTextWithAI(text, config) {
  if (!config.openrouterKey) {
    const error = new Error('OPENROUTER_API_KEY не задан');
    error.code = 'unconfigured';
    throw error;
  }

  const payload = await callModel({
    url: OPENROUTER_URL,
    apiKey: config.openrouterKey,
    model: config.textModel,
    extraHeaders: OPENROUTER_HEADERS,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: String(text).slice(0, 500) },
    ],
  });

  return { items: extractItems(payload), usage: payload?.usage ?? null };
}

/** Распознавание по фотографии. Требует модель с приёмом изображений. */
export async function recognizePhotoWithAI(imageDataUrl, config) {
  if (!config.openrouterKey) {
    const error = new Error('OPENROUTER_API_KEY не задан — фото распознавать нечем');
    error.code = 'unconfigured';
    throw error;
  }

  const payload = await callModel({
    url: OPENROUTER_URL,
    apiKey: config.openrouterKey,
    model: config.visionModel,
    extraHeaders: OPENROUTER_HEADERS,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: PHOTO_PROMPT },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
  });

  const items = extractItems(payload);
  return {
    items,
    confidence: items.length > 0 ? Math.min(...items.map((item) => item.confidence)) : 0,
    usage: payload?.usage ?? null,
  };
}
