/**
 * Колесо выбора значения — как в онбординге оригинала (рост, вес, дата рождения).
 *
 * Реализовано на нативной прокрутке со scroll-snap, а не на жестах: так работает
 * инерция и «липкость» из коробки, одинаково на iOS и Android, и не конфликтует
 * со свайпом закрытия Telegram.
 */

import { useEffect, useRef, useCallback } from 'react';
import { haptic } from '../lib/tg.js';

const ITEM_HEIGHT = 44;
const VISIBLE = 5;

export function WheelPicker({ options, value, onChange, className = '', ariaLabel }) {
  const scrollRef = useRef(null);
  const settleTimer = useRef(null);
  // Значение, которое мы сами только что проскроллили — чтобы не зациклить
  // обновление: onChange → новое value → программный скролл → onChange…
  const selfSet = useRef(null);

  const padding = (ITEM_HEIGHT * (VISIBLE - 1)) / 2;
  const index = Math.max(0, options.findIndex((option) => option.value === value));

  const scrollToIndex = useCallback(
    (target, behavior = 'auto') => {
      const node = scrollRef.current;
      if (!node) return;
      node.scrollTo({ top: target * ITEM_HEIGHT, behavior });
    },
    [],
  );

  // Синхронизация внешнего значения с позицией прокрутки.
  useEffect(() => {
    if (selfSet.current === value) return;
    scrollToIndex(index);
  }, [value, index, scrollToIndex]);

  const handleScroll = useCallback(() => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    // Событие scroll летит десятками в секунду; значение фиксируем,
    // только когда прокрутка остановилась.
    settleTimer.current = setTimeout(() => {
      const node = scrollRef.current;
      if (!node) return;
      const nextIndex = Math.round(node.scrollTop / ITEM_HEIGHT);
      const clamped = Math.min(Math.max(nextIndex, 0), options.length - 1);
      const option = options[clamped];
      if (option && option.value !== value) {
        selfSet.current = option.value;
        haptic.select();
        onChange(option.value);
      }
    }, 90);
  }, [options, value, onChange]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  return (
    <div className={`relative ${className}`} style={{ height: ITEM_HEIGHT * VISIBLE }}>
      {/* Подсветка выбранной строки */}
      <div
        className="pointer-events-none absolute inset-x-0 z-0 rounded-xl2 bg-accent-soft"
        style={{ height: ITEM_HEIGHT, top: padding }}
        aria-hidden
      />

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="listbox"
        aria-label={ariaLabel}
        className="no-scrollbar snap-wheel relative z-10 h-full overflow-y-auto"
        style={{ paddingTop: padding, paddingBottom: padding }}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <div
              key={String(option.value)}
              role="option"
              aria-selected={selected}
              onClick={() => {
                selfSet.current = option.value;
                onChange(option.value);
                scrollToIndex(options.indexOf(option), 'smooth');
              }}
              className={`snap-item flex cursor-pointer items-center justify-center transition-all duration-150
                ${selected ? 'text-[19px] font-semibold text-ink' : 'text-[17px] text-muted opacity-60'}`}
              style={{ height: ITEM_HEIGHT }}
            >
              {option.label}
            </div>
          );
        })}
      </div>

      {/* Затемнение краёв, чтобы список «уходил в туман», как в оригинале */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-12 bg-gradient-to-b from-card to-transparent"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-12 bg-gradient-to-t from-card to-transparent"
        aria-hidden
      />
    </div>
  );
}

/** Два колеса рядом — для даты рождения (месяц и год). */
export function DualWheel({ left, right, className = '' }) {
  return (
    <div className={`flex gap-3 ${className}`}>
      <WheelPicker {...left} className="flex-1" />
      <WheelPicker {...right} className="flex-1" />
    </div>
  );
}
