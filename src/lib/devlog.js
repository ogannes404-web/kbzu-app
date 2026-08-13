/**
 * Запись сессии для отладки.
 *
 * Пишет в журнал всё, что происходит с приложением: переходы между экранами,
 * нажатия, подтормаживания, ошибки, запросы к серверу. Нужна, чтобы не заставлять
 * человека описывать словами «вот тут подвисло» — журнал скажет точнее.
 *
 * ВАЖНО: работает только в режиме разработки. В собранное приложение не попадает —
 * весь модуль отсекается по `import.meta.env.DEV` на этапе сборки, вместе с ним
 * отваливается и всё, что он тянет.
 *
 * Журнал лежит в localStorage и переживает перезагрузку страницы: если приложение
 * упало, запись о падении сохранится.
 */

const STORAGE_KEY = 'kbzu.devlog';
const MAX_ENTRIES = 800;

/** Подтормаживанием считаем задержку главного потока дольше этого порога. */
const LONG_TASK_MS = 100;

/** Медленным считаем ответ сервера дольше этого времени. */
const SLOW_REQUEST_MS = 3000;

let entries = [];
let started = false;
let sessionStart = 0;

function now() {
  return Math.round(performance.now() - sessionStart);
}

function push(type, data) {
  entries.push({ t: now(), type, ...data });
  // Держим только хвост: длинная сессия не должна упереться в квоту хранилища.
  if (entries.length > MAX_ENTRIES) entries = entries.slice(-MAX_ENTRIES);
  save();
}

let saveTimer = null;
function save() {
  // Пишем пачкой: запись в localStorage синхронная, и на каждый клик её дёргать
  // нельзя — сама станет причиной тормозов, которые мы измеряем.
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ startedAt: new Date().toISOString(), entries }));
    } catch {
      // Квота переполнена — сбрасываем половину и пробуем ещё раз.
      entries = entries.slice(-Math.floor(MAX_ENTRIES / 2));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ startedAt: new Date().toISOString(), entries }));
      } catch {
        /* совсем нет места — молча продолжаем, журнал не важнее приложения */
      }
    }
  }, 400);
}

/**
 * Короткое человекочитаемое описание элемента, по которому нажали.
 *
 * Список селекторов намеренно широкий: если сюда не попадёт кликабельный
 * элемент, в журнале он окажется безымянным «div», и при разборе записи
 * это выглядит как нажатие мимо кнопки — то есть как несуществующая
 * проблема удобства. Один раз я на этом уже обманулся: элементы колеса-пикера
 * имеют role="option" и не подходили под прежний список.
 */
const CLICKABLE = [
  'button',
  'a',
  'input',
  'textarea',
  'select',
  'label',
  '[role="button"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[onclick]',
  '[tabindex]',
].join(', ');

function describe(element) {
  if (!element) return '?';

  const target = element.closest(CLICKABLE);

  if (!target) {
    // Не нашли кликабельного предка — берём текст самого элемента,
    // чтобы понимать, куда именно пришёлся промах.
    const own = element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 30);
    return own ? `(мимо кнопки: ${own})` : `(мимо кнопки: ${element.tagName?.toLowerCase() ?? '?'})`;
  }

  const label =
    target.getAttribute('aria-label') ||
    target.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ||
    target.getAttribute('placeholder') ||
    target.tagName.toLowerCase();

  return label || target.tagName.toLowerCase();
}

export function startDevLog() {
  if (started || typeof window === 'undefined') return;
  started = true;
  sessionStart = performance.now();

  entries = [];
  push('start', {
    url: location.href,
    screen: `${window.innerWidth}x${window.innerHeight}`,
    ua: navigator.userAgent.slice(0, 120),
    touch: navigator.maxTouchPoints > 0,
  });

  // ── Нажатия ──────────────────────────────────────────────
  document.addEventListener(
    'click',
    (event) => push('click', { target: describe(event.target) }),
    { capture: true, passive: true },
  );

  // ── Подтормаживания главного потока ──────────────────────
  // longtask ловит именно то, что человек ощущает как «залипло»:
  // блокировку потока дольше 50 мс. Порог поднят до 100, чтобы
  // не забивать журнал мелочью.
  try {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.duration >= LONG_TASK_MS) {
          push('lag', { ms: Math.round(entry.duration) });
        }
      }
    });
    observer.observe({ entryTypes: ['longtask'] });
  } catch {
    /* Safari и старые браузеры longtask не поддерживают */
  }

  // ── Ошибки ───────────────────────────────────────────────
  window.addEventListener('error', (event) => {
    push('error', {
      message: String(event.message).slice(0, 200),
      source: `${event.filename?.split('/').pop() ?? '?'}:${event.lineno}`,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    push('error', { message: `Необработанный отказ: ${String(event.reason).slice(0, 200)}` });
  });

  // Ошибки, выведенные в консоль, тоже важны — React ругается именно так.
  const originalError = console.error;
  console.error = (...args) => {
    push('console', { message: args.map(String).join(' ').slice(0, 200) });
    originalError.apply(console, args);
  };

  // ── Запросы к серверу ────────────────────────────────────
  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const url = String(args[0]?.url ?? args[0]);
    const startedAt = performance.now();
    try {
      const response = await originalFetch(...args);
      const ms = Math.round(performance.now() - startedAt);
      push('request', {
        url: url.slice(0, 80),
        status: response.status,
        ms,
        slow: ms > SLOW_REQUEST_MS,
      });
      return response;
    } catch (error) {
      push('request', {
        url: url.slice(0, 80),
        status: 'сбой',
        ms: Math.round(performance.now() - startedAt),
        message: String(error.message).slice(0, 120),
      });
      throw error;
    }
  };

  // ── Доступ снаружи ───────────────────────────────────────
  window.__kbzuLog = {
    get: () => entries,
    clear: () => {
      entries = [];
      save();
    },
    report: () => formatReport(entries),
  };
}

/**
 * Отметка о переходе на другой экран. Вызывается из App.
 *
 * Повтор того же экрана подряд не пишем: React в режиме разработки вызывает
 * эффекты дважды, и без этой проверки каждый переход дублировался бы в журнале.
 */
export function logScreen(name, extra = {}) {
  if (!started) return;

  const lastScreen = [...entries].reverse().find((entry) => entry.type === 'screen');
  if (lastScreen?.name === name && lastScreen?.detail === extra.detail) return;

  push('screen', { name, ...extra });
}

/** Отметка о заметном действии внутри приложения. */
export function logAction(name, extra = {}) {
  if (!started) return;
  push('action', { name, ...extra });
}

/**
 * Текстовый отчёт по журналу — то, что читаю я.
 * Сводка сверху, чтобы сразу видеть проблемы, потом хронология.
 */
export function formatReport(list = entries) {
  const lags = list.filter((e) => e.type === 'lag');
  const errors = list.filter((e) => e.type === 'error' || e.type === 'console');
  const requests = list.filter((e) => e.type === 'request');
  const slowRequests = requests.filter((e) => e.slow);
  const screens = list.filter((e) => e.type === 'screen');

  const lines = [];
  lines.push('=== СВОДКА ===');
  lines.push(`Длительность: ${Math.round((list.at(-1)?.t ?? 0) / 1000)} с`);
  lines.push(`Экранов пройдено: ${screens.length}`);
  lines.push(`Нажатий: ${list.filter((e) => e.type === 'click').length}`);
  lines.push(`Подтормаживаний (>${LONG_TASK_MS} мс): ${lags.length}`);
  if (lags.length > 0) {
    const worst = Math.max(...lags.map((e) => e.ms));
    const total = lags.reduce((sum, e) => sum + e.ms, 0);
    lines.push(`  худшее: ${worst} мс, суммарно потеряно: ${total} мс`);
  }
  lines.push(`Ошибок: ${errors.length}`);
  lines.push(`Запросов к серверу: ${requests.length}, из них медленных: ${slowRequests.length}`);

  if (errors.length > 0) {
    lines.push('');
    lines.push('=== ОШИБКИ ===');
    for (const error of errors.slice(0, 20)) {
      lines.push(`[${(error.t / 1000).toFixed(1)}с] ${error.message}${error.source ? ` (${error.source})` : ''}`);
    }
  }

  lines.push('');
  lines.push('=== ХРОНОЛОГИЯ ===');
  for (const entry of list) {
    const time = `${(entry.t / 1000).toFixed(1)}с`.padStart(7);
    switch (entry.type) {
      case 'start':
        lines.push(`${time}  ▶ старт · экран ${entry.screen} · ${entry.touch ? 'сенсорный' : 'мышь'}`);
        break;
      case 'screen':
        lines.push(`${time}  ▬ ЭКРАН: ${entry.name}`);
        break;
      case 'click':
        lines.push(`${time}  · нажатие: ${entry.target}`);
        break;
      case 'action':
        lines.push(`${time}  ★ ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`);
        break;
      case 'lag':
        lines.push(`${time}  ⚠ ПОДТОРМОЗИЛО ${entry.ms} мс`);
        break;
      case 'request':
        lines.push(`${time}  → ${entry.url} · ${entry.status} · ${entry.ms} мс${entry.slow ? ' ⚠ медленно' : ''}`);
        break;
      case 'error':
      case 'console':
        lines.push(`${time}  ✖ ${entry.message}`);
        break;
      default:
        break;
    }
  }

  return lines.join('\n');
}

/** Чтение журнала из хранилища — переживает перезагрузку и падение страницы. */
export function readStoredLog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
