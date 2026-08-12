/**
 * Обёртка над window.Telegram.WebApp.
 *
 * Вне Telegram (локальный `npm run dev`, обычный браузер) подставляется мок с той же
 * формой API, а MainButton/BackButton рисуются React-компонентами из components/TgChrome.jsx.
 * Благодаря этому весь остальной код никогда не проверяет «а мы точно в телеге?».
 */

const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

/** Подписка на изменения состояния мок-кнопок (нужна только вне Telegram). */
export function subscribeChrome(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function createButtonMock(kind) {
  return {
    kind,
    isVisible: false,
    isActive: true,
    isProgressVisible: false,
    text: '',
    color: null,
    textColor: null,
    _handlers: new Set(),
    setText(text) {
      this.text = text;
      emit();
      return this;
    },
    setParams(params = {}) {
      if (params.text !== undefined) this.text = params.text;
      if (params.is_active !== undefined) this.isActive = params.is_active;
      if (params.is_visible !== undefined) this.isVisible = params.is_visible;
      if (params.color !== undefined) this.color = params.color;
      if (params.text_color !== undefined) this.textColor = params.text_color;
      emit();
      return this;
    },
    show() {
      this.isVisible = true;
      emit();
      return this;
    },
    hide() {
      this.isVisible = false;
      emit();
      return this;
    },
    enable() {
      this.isActive = true;
      emit();
      return this;
    },
    disable() {
      this.isActive = false;
      emit();
      return this;
    },
    showProgress() {
      this.isProgressVisible = true;
      emit();
      return this;
    },
    hideProgress() {
      this.isProgressVisible = false;
      emit();
      return this;
    },
    onClick(handler) {
      this._handlers.add(handler);
      return this;
    },
    offClick(handler) {
      this._handlers.delete(handler);
      return this;
    },
    /** Вызывается фолбэк-кнопкой из React. */
    click() {
      if (!this.isActive) return;
      for (const handler of [...this._handlers]) handler();
    },
  };
}

function createMock() {
  const themeListeners = new Set();
  return {
    isMock: true,
    initData: '',
    initDataUnsafe: {},
    platform: 'unknown',
    version: '7.0',
    colorScheme: window?.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light',
    themeParams: {},
    viewportHeight: window?.innerHeight ?? 800,
    viewportStableHeight: window?.innerHeight ?? 800,
    isExpanded: true,
    MainButton: createButtonMock('main'),
    BackButton: createButtonMock('back'),
    SettingsButton: createButtonMock('settings'),
    HapticFeedback: {
      impactOccurred() {},
      notificationOccurred() {},
      selectionChanged() {},
    },
    ready() {},
    expand() {},
    close() {},
    enableClosingConfirmation() {},
    disableClosingConfirmation() {},
    setHeaderColor() {},
    setBackgroundColor() {},
    onEvent(event, handler) {
      if (event === 'themeChanged') themeListeners.add(handler);
    },
    offEvent(event, handler) {
      if (event === 'themeChanged') themeListeners.delete(handler);
    },
    showAlert(message, callback) {
      window.alert(message);
      callback?.();
    },
    showConfirm(message, callback) {
      callback?.(window.confirm(message));
    },
    showPopup(params, callback) {
      const text = [params?.title, params?.message].filter(Boolean).join('\n\n');
      window.alert(text);
      callback?.(params?.buttons?.[0]?.id ?? '');
    },
    openTelegramLink(url) {
      window.open(url, '_blank');
    },
    openLink(url) {
      window.open(url, '_blank');
    },
    _emitTheme(scheme) {
      this.colorScheme = scheme;
      for (const handler of themeListeners) handler();
      emit();
    },
  };
}

function resolve() {
  if (typeof window === 'undefined') return createMock();
  const real = window.Telegram?.WebApp;
  // Скрипт telegram-web-app.js подключается всегда, но вне клиента Telegram
  // platform === 'unknown', и нативные кнопки просто не рисуются — там нужен мок.
  if (real && real.platform && real.platform !== 'unknown') return real;
  if (!window.__kbzuTgMock) window.__kbzuTgMock = createMock();
  return window.__kbzuTgMock;
}

export const tg = resolve();

export const isTelegram = !tg.isMock;

/** Стартовая инициализация — вызывается один раз из App. */
export function initTelegram() {
  try {
    tg.ready?.();
    tg.expand?.();
    tg.enableClosingConfirmation?.();
  } catch {
    /* старые клиенты могут не знать часть методов */
  }
}

/** Данные пользователя из initData. Вне Telegram — заглушка для отладки. */
export function getTelegramUser() {
  const user = tg.initDataUnsafe?.user;
  if (user) {
    return {
      id: user.id,
      firstName: user.first_name ?? '',
      lastName: user.last_name ?? '',
      username: user.username ?? '',
      languageCode: user.language_code ?? 'ru',
      photoUrl: user.photo_url ?? '',
    };
  }
  return { id: null, firstName: 'Гость', lastName: '', username: '', languageCode: 'ru', photoUrl: '' };
}

/* ─────────────────────── хаптика ─────────────────────── */

export const haptic = {
  light: () => safe(() => tg.HapticFeedback?.impactOccurred('light')),
  medium: () => safe(() => tg.HapticFeedback?.impactOccurred('medium')),
  heavy: () => safe(() => tg.HapticFeedback?.impactOccurred('heavy')),
  select: () => safe(() => tg.HapticFeedback?.selectionChanged()),
  success: () => safe(() => tg.HapticFeedback?.notificationOccurred('success')),
  warning: () => safe(() => tg.HapticFeedback?.notificationOccurred('warning')),
  error: () => safe(() => tg.HapticFeedback?.notificationOccurred('error')),
};

function safe(fn) {
  try {
    fn();
  } catch {
    /* хаптика не критична — молча пропускаем */
  }
}

/* ─────────────────────── диалоги ─────────────────────── */

export function showAlert(message) {
  return new Promise((resolve) => {
    try {
      tg.showAlert(String(message), () => resolve());
    } catch {
      window.alert(String(message));
      resolve();
    }
  });
}

export function showConfirm(message) {
  return new Promise((resolve) => {
    try {
      tg.showConfirm(String(message), (ok) => resolve(Boolean(ok)));
    } catch {
      resolve(window.confirm(String(message)));
    }
  });
}

/**
 * Попап «Успешно / План пересчитан» с двумя кнопками — как на скриншоте профиля.
 * На клиентах без showPopup (Bot API < 6.2) деградируем до обычного alert.
 */
export function showPopup({ title, message, buttons }) {
  return new Promise((resolve) => {
    try {
      if (typeof tg.showPopup !== 'function') throw new Error('no showPopup');
      tg.showPopup({ title, message, buttons }, (buttonId) => resolve(buttonId));
    } catch {
      window.alert([title, message].filter(Boolean).join('\n\n'));
      resolve(buttons?.[0]?.id ?? '');
    }
  });
}
