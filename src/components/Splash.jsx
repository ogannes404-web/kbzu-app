/**
 * Стартовая заставка.
 *
 * Нужна не для красоты: пока читается localStorage и отвечает облако, экран
 * иначе моргнёт пустым белым прямоугольником или, хуже, на секунду покажет
 * онбординг уже прошедшему его человеку. Заставка закрывает этот момент.
 *
 * Держим её недолго и убираем по таймеру — состояние из localStorage
 * поднимается синхронно, а ответа облака ждать незачем.
 */

import { useEffect, useState } from 'react';

const MIN_DURATION_MS = 900;

export function Splash({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const fade = setTimeout(() => setLeaving(true), MIN_DURATION_MS);
    const done = setTimeout(onDone, MIN_DURATION_MS + 260);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center bg-accent transition-opacity
                  duration-[260ms] ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      <div className="animate-pop-in text-center">
        <div className="text-[56px] leading-none">🥑</div>
        <h1 className="mt-4 text-[34px] font-bold tracking-tight text-[rgb(var(--c-accent-ink))]">KBZU</h1>
        <p className="mt-1 text-[15px] font-medium text-[rgb(var(--c-accent-ink))]/80">Просто. Умно. В форме.</p>
      </div>
    </div>
  );
}
