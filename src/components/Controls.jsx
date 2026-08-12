/** Мелкие переиспользуемые элементы управления: карточка-вариант, тумблер, поле ввода, строка списка. */

import { useState } from 'react';
import { haptic } from '../lib/tg.js';

/**
 * Карточка выбора. В оригинале выбранный вариант заливается тёмным —
 * здесь роль «выбранного» играет акцентный цвет палитры.
 */
export function OptionCard({ selected, onClick, icon, title, description, className = '' }) {
  return (
    <button
      type="button"
      onClick={() => {
        haptic.select();
        onClick?.();
      }}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-xl2 px-4 py-3.5 text-left transition
        active:scale-[.99]
        ${selected ? 'bg-accent text-[rgb(var(--c-accent-ink))] shadow-card' : 'bg-card text-ink shadow-card'}
        ${className}`}
    >
      {icon && <span className="shrink-0 text-[26px] leading-none">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-semibold">{title}</span>
        {description && (
          <span className={`block truncate text-[13px] ${selected ? 'opacity-80' : 'text-muted'}`}>{description}</span>
        )}
      </span>
    </button>
  );
}

/** Тумблер на два-три положения: «Метрическая / Имперская». */
export function Segmented({ options, value, onChange, className = '' }) {
  return (
    <div className={`flex gap-2 ${className}`} role="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => {
              haptic.select();
              onChange(option.value);
            }}
            className={`flex-1 rounded-xl2 py-3 text-[15px] font-semibold transition active:scale-[.98]
              ${selected ? 'bg-accent text-[rgb(var(--c-accent-ink))]' : 'bg-hair/60 text-muted'}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Поле ввода с валидацией.
 *
 * Ошибка показывается только после того, как человек ушёл из поля или нажал
 * сохранение: подсвечивать «Заполните поле» на первом же символе — раздражает.
 */
export function Field({ label, value, onChange, error, showError, suffix, inputMode = 'decimal', placeholder, autoFocus }) {
  const [touched, setTouched] = useState(false);
  const visible = error && (showError || touched);

  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>}
      <span
        className={`flex items-center gap-2 rounded-xl2 border px-4 py-3 transition
          ${visible ? 'border-danger bg-danger/5' : 'border-hair bg-card focus-within:border-accent'}`}
      >
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => setTouched(true)}
          inputMode={inputMode}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-muted"
        />
        {suffix && <span className="shrink-0 text-[15px] text-muted">{suffix}</span>}
      </span>
      {visible && <span className="mt-1.5 block text-[13px] text-danger">{error}</span>}
    </label>
  );
}

/** Строка списка настроек: иконка, подпись, значение и шеврон. */
export function Row({ icon, label, value, onClick, danger = false }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`hairline flex w-full items-center gap-3 px-4 py-3.5 text-left transition
        ${onClick ? 'active:bg-bg' : ''}`}
    >
      {icon && <span className="shrink-0 text-[20px] leading-none">{icon}</span>}
      <span className={`flex-1 truncate text-[16px] ${danger ? 'text-danger' : 'text-ink'}`}>{label}</span>
      {value !== undefined && <span className="shrink-0 text-[16px] font-semibold text-ink">{value}</span>}
      {onClick && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </Tag>
  );
}

/** Значение с карандашиком — «Калории 2188 ✏» в профиле. */
export function EditableValue({ value, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 transition active:scale-95 ${className}`}
    >
      <span>{value}</span>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-muted" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4 12.5-12.5z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
