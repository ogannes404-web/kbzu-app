/**
 * Нижняя модалка. В оригинале так открываются пикеры профиля
 * (пол, возраст, рост, вес, диета, активность, язык, единицы).
 */

import { useEffect } from 'react';
import { haptic } from '../lib/tg.js';

export function Sheet({ open, onClose, title, children, footer }) {
  // Пока модалка открыта, фон скроллиться не должен — иначе в WebView
  // прокручивается страница под ней, а не содержимое модалки.
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button
        type="button"
        aria-label="Закрыть"
        onClick={() => {
          haptic.light();
          onClose?.();
        }}
        className="absolute inset-0 animate-fade-in bg-black/45"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full max-w-md animate-sheet-up rounded-t-[26px] bg-card shadow-sheet"
        style={{ paddingBottom: 'var(--tg-safe-bottom)' }}
      >
        <div className="flex items-center justify-between px-5 pb-2 pt-5">
          <h2 className="text-[20px] font-bold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted
                       transition active:scale-90 hover:bg-bg"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 pb-4">{children}</div>

        {footer && <div className="border-t border-hair px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}
