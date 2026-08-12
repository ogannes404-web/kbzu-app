/**
 * Хранилище состояния.
 *
 * Основной носитель — localStorage (синхронный, мгновенный, переживает перезагрузку).
 * Зеркало — Telegram.CloudStorage: асинхронный, привязан к аккаунту Telegram,
 * поэтому данные переезжают между устройствами. При старте читаем оба и берём
 * ту версию, у которой больше `updatedAt`.
 *
 * Даты сериализуются в ISO-строки и восстанавливаются обратно в Date при чтении —
 * JSON.parse сам этого не делает, и без ревайвера план ломается на первой же дате.
 */

import { tg } from './tg.js';

const KEY = 'kbzu.state.v1';

/** Поля, которые обязаны быть объектами Date после десериализации. */
const DATE_PATHS = [
  ['profile', 'birthDate'],
  ['profile', 'targetDate'],
  ['plan', 'targetDate'],
  ['subscription', 'trialStartedAt'],
  ['subscription', 'expiresAt'],
];

function reviveDates(state) {
  if (!state || typeof state !== 'object') return state;
  for (const path of DATE_PATHS) {
    let node = state;
    for (let i = 0; i < path.length - 1; i += 1) node = node?.[path[i]];
    const key = path.at(-1);
    const raw = node?.[key];
    if (typeof raw === 'string') {
      const date = new Date(raw);
      if (!Number.isNaN(date.getTime())) node[key] = date;
    }
  }
  return state;
}

function hasLocalStorage() {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false; // приватный режим в некоторых WebView кидает SecurityError
  }
}

/**
 * CloudStorage доступен не всегда:
 *   · появился только в Bot API 6.9 — на старых клиентах вызов пишет ошибку в консоль;
 *   · вне Telegram его нет вовсе.
 *
 * Обращаемся через обёртку `tg`, а не через window.Telegram напрямую: иначе
 * в обычном браузере мы бы дотянулись до настоящего SDK в обход мока и получили
 * «CloudStorage is not supported in version 6.0» на каждом сохранении.
 */
function cloudStorage() {
  if (tg.isMock) return null;
  if (typeof tg.isVersionAtLeast === 'function' && !tg.isVersionAtLeast('6.9')) return null;
  const cs = tg.CloudStorage;
  return cs && typeof cs.getItem === 'function' ? cs : null;
}

export function readLocal() {
  if (!hasLocalStorage()) return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    return reviveDates(JSON.parse(raw));
  } catch {
    return null; // битый JSON лечим сбросом, а не белым экраном
  }
}

export function writeLocal(state) {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* квота переполнена — тихо переживаем, облако всё равно попробует записать */
  }
}

export function readCloud() {
  return new Promise((resolve) => {
    const cs = cloudStorage();
    if (!cs) return resolve(null);
    try {
      cs.getItem(KEY, (error, value) => {
        if (error || !value) return resolve(null);
        try {
          resolve(reviveDates(JSON.parse(value)));
        } catch {
          resolve(null);
        }
      });
    } catch {
      resolve(null);
    }
  });
}

export function writeCloud(state) {
  const cs = cloudStorage();
  if (!cs) return;
  try {
    // Лимит CloudStorage — 4096 байт на ключ. Дневник может вырасти больше,
    // поэтому в облако кладём только профиль, план и подписку: они маленькие
    // и именно их обидно потерять при переустановке.
    const slim = {
      version: state.version,
      updatedAt: state.updatedAt,
      profile: state.profile,
      plan: state.plan,
      settings: state.settings,
      subscription: state.subscription,
      onboardingDone: state.onboardingDone,
    };
    cs.setItem(KEY, JSON.stringify(slim), () => {});
  } catch {
    /* облако недоступно — данные всё равно лежат локально */
  }
}

/** Мержим локальное и облачное: выигрывает более свежая запись профиля. */
export async function loadState() {
  const local = readLocal();
  const cloud = await readCloud();

  if (!cloud) return local;
  if (!local) return cloud;

  const localTime = Number(new Date(local.updatedAt ?? 0));
  const cloudTime = Number(new Date(cloud.updatedAt ?? 0));

  if (cloudTime > localTime) {
    // Дневник в облаке не хранится — берём облачный профиль, но локальные записи.
    return { ...cloud, diary: local.diary ?? {} };
  }
  return local;
}

export function saveState(state) {
  const stamped = { ...state, updatedAt: new Date().toISOString() };
  writeLocal(stamped);
  writeCloud(stamped);
  return stamped;
}

export function clearState() {
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
  const cs = cloudStorage();
  if (cs?.removeItem) {
    try {
      cs.removeItem(KEY, () => {});
    } catch {
      /* ignore */
    }
  }
}

/** Экспорт дневника файлом — кнопка в профиле. */
export function exportState(state) {
  return JSON.stringify(state, null, 2);
}

export function importState(json) {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    return reviveDates(parsed);
  } catch {
    return null;
  }
}
