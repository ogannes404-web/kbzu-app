/**
 * Подмена нативных кнопок Telegram для запуска вне клиента.
 *
 * В самом Telegram MainButton и BackButton рисует система, и здесь ничего не рендерится.
 * В обычном браузере (локальная разработка, отладка) вместо них показываются React-кнопки,
 * подписанные на тот же мок — поэтому экраны выглядят и ведут себя одинаково в обоих средах.
 */

import { useEffect, useState } from 'react';
import { tg, isTelegram, subscribeChrome } from '../lib/tg.js';

export function TgChrome() {
  const [, force] = useState(0);

  useEffect(() => subscribeChrome(() => force((n) => n + 1)), []);

  if (isTelegram) return null;

  const main = tg.MainButton;
  const back = tg.BackButton;

  return (
    <>
      {back?.isVisible && (
        <button
          type="button"
          onClick={() => back.click()}
          aria-label="Назад"
          className="fixed left-3 top-3 z-50 flex h-9 w-9 items-center justify-center rounded-full
                     bg-card text-ink shadow-card active:scale-95 transition"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}

      {main?.isVisible && (
        <div
          className="fixed inset-x-0 bottom-0 z-50 border-t border-hair bg-card px-4 pt-3"
          style={{ paddingBottom: 'calc(12px + var(--tg-safe-bottom))' }}
        >
          <button
            type="button"
            disabled={!main.isActive}
            onClick={() => main.click()}
            className="btn-primary flex items-center justify-center gap-2"
          >
            {main.isProgressVisible && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            )}
            {main.text}
          </button>
        </div>
      )}
    </>
  );
}

/**
 * Отступ снизу, чтобы контент не уезжал под фолбэк-кнопку.
 * В Telegram кнопка системная и место под неё выделяет клиент, поэтому отступ нулевой.
 */
export function MainButtonSpacer() {
  const [, force] = useState(0);
  useEffect(() => subscribeChrome(() => force((n) => n + 1)), []);

  if (isTelegram || !tg.MainButton?.isVisible) return null;
  return <div className="h-24" aria-hidden />;
}
