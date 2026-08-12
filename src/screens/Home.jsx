/**
 * Главный экран: выбранный день, остаток калорий, БЖУ, полезность и дневник.
 * Структура повторяет оригинал сверху вниз.
 */

import { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { Ring, HealthBar } from '../components/Ring.jsx';
import { MACRO_TINTS } from './onboarding/FinishSteps.jsx';
import {
  calcRemaining,
  calcHealthScore,
  formatHealthScore,
  healthScoreEmoji,
  startOfDay,
} from '../lib/calc.js';
import { weekDays, monthGrid, isSameDay, isToday, formatMonthYear, WEEKDAYS_SHORT, dayKey } from '../lib/date.js';
import { haptic } from '../lib/tg.js';
import { useBackButton } from '../lib/tgHooks.js';
import { getTelegramUser } from '../lib/tg.js';

export function Home({ onOpenProfile, onOpenStats, onAdd, onOpenEntry }) {
  const { t, lang, plan, entriesFor, hasEntries } = useApp();
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useBackButton(null);

  const entries = entriesFor(selected);
  const { eaten, remaining } = useMemo(() => calcRemaining(plan, entries), [plan, entries]);
  const health = useMemo(() => calcHealthScore(entries, plan), [entries, plan]);

  const days = useMemo(() => (calendarOpen ? monthGrid(selected) : weekDays(selected)), [calendarOpen, selected]);

  const macros = [
    { key: 'protein', short: t('metric.protein.short'), label: t('metric.protein') },
    { key: 'fat', short: t('metric.fat.short'), label: t('metric.fat') },
    { key: 'carbs', short: t('metric.carbs.short'), label: t('metric.carbs') },
  ];

  const overeaten = remaining.calories < 0;

  return (
    <div className="min-h-full bg-bg pb-28">
      <Header onOpenProfile={onOpenProfile} onOpenStats={onOpenStats} t={t} />

      <div className="px-4">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              haptic.light();
              setCalendarOpen((open) => !open);
            }}
            aria-expanded={calendarOpen}
            aria-label={formatMonthYear(selected, lang)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-card transition active:scale-90"
          >
            <svg
              viewBox="0 0 24 24"
              className={`h-5 w-5 text-ink transition-transform ${calendarOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <span className="text-[17px] font-bold text-ink">{formatMonthYear(selected, lang)}</span>

          <button
            type="button"
            onClick={() => {
              haptic.light();
              setSelected(startOfDay(new Date()));
            }}
            className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-bg transition active:scale-95"
          >
            {t('common.today')}
          </button>
        </div>

        <DayStrip
          days={days}
          selected={selected}
          onSelect={(day) => {
            haptic.select();
            setSelected(day);
          }}
          hasEntries={hasEntries}
          lang={lang}
          expanded={calendarOpen}
        />

        <section className="card mt-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[13px] text-muted">
                🔥 {overeaten ? t('home.overeaten') : t('home.remaining')}
              </p>
              <p className={`mt-1 text-[42px] font-bold leading-none ${overeaten ? 'text-danger' : 'text-ink'}`}>
                {Math.abs(remaining.calories)}
              </p>
            </div>

            <Ring value={eaten.calories} goal={plan?.calories ?? 0} size={82} stroke={7}>
              <span className="text-[12px] font-semibold text-muted">{eaten.calories}</span>
              <span className="text-[11px] text-muted">/ {plan?.calories ?? 0}</span>
            </Ring>
          </div>

          <div className="mt-4 rounded-xl2 bg-bg p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">💗 {t('home.health')}</span>
              <span className="flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-bold text-[rgb(var(--c-accent-ink))]">
                {formatHealthScore(health)}/10 <span aria-hidden>{healthScoreEmoji(health)}</span>
              </span>
            </div>
            <HealthBar value={health} goal={10} />
          </div>
        </section>

        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {macros.map((macro) => {
            const tint = MACRO_TINTS[macro.key];
            const goal = plan?.[macro.key] ?? 0;
            return (
              <div key={macro.key} className="card flex flex-col items-center p-3">
                <Ring
                  value={eaten[macro.key]}
                  goal={goal}
                  size={54}
                  stroke={5}
                  color={tint.ring}
                >
                  <span className={`text-[13px] font-bold ${tint.badge.split(' ')[1]}`}>{macro.short}</span>
                </Ring>
                <p className="mt-2 text-[13px] font-semibold text-ink">
                  {eaten[macro.key]}
                  <span className="text-muted">/{goal}</span>
                </p>
                <p className="text-[12px] text-muted">{macro.label}</p>
              </div>
            );
          })}
        </div>

        <h2 className="mb-2 mt-6 text-[18px] font-bold text-ink">{t('home.history')}</h2>

        {entries.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-10 text-center">
            <span className="text-[46px]">🍽️</span>
            <p className="mt-3 text-[17px] font-semibold text-ink">{t('home.empty.title')}</p>
            <p className="mt-1 text-[14px] text-muted">{t('home.empty.sub')}</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {entries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} onOpen={() => onOpenEntry(entry, selected)} t={t} />
            ))}
          </ul>
        )}
      </div>

      <AddButton open={menuOpen} onToggle={setMenuOpen} onPick={onAdd} t={t} />
    </div>
  );
}

function Header({ onOpenProfile, onOpenStats, t }) {
  const user = getTelegramUser();
  return (
    <header className="flex items-center justify-between px-4 py-4">
      <div className="flex min-w-0 items-center gap-2.5">
        {user.photoUrl ? (
          <img src={user.photoUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-[18px]">🥑</span>
        )}
        <span className="truncate text-[19px] font-bold text-ink">{t('app.name')}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenStats}
          aria-label={t('home.stats')}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-ink shadow-card
                     transition active:scale-90"
        >
          <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 20V10M12 20V4M19 20v-7" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-1.5 rounded-full bg-card px-3.5 py-2 text-[13px] font-semibold text-ink shadow-card
                     transition active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="8" r="3.5" />
            <path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" strokeLinecap="round" />
          </svg>
          {t('home.profile')}
        </button>
      </div>
    </header>
  );
}

/** Лента дат: неделя или полный месяц, если развернули календарь. */
function DayStrip({ days, selected, onSelect, hasEntries, lang, expanded }) {
  const labels = WEEKDAYS_SHORT[lang] ?? WEEKDAYS_SHORT.ru;
  const currentMonth = selected.getMonth();

  return (
    <div className="card p-2">
      <div className="grid grid-cols-7 gap-1">
        {labels.map((label) => (
          <span key={label} className="py-1 text-center text-[11px] font-medium text-muted">
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const active = isSameDay(day, selected);
          const today = isToday(day);
          const outside = expanded && day.getMonth() !== currentMonth;
          return (
            <button
              key={dayKey(day)}
              type="button"
              onClick={() => onSelect(day)}
              aria-pressed={active}
              className={`flex flex-col items-center rounded-xl2 py-1.5 transition active:scale-95
                ${active ? 'bg-accent text-[rgb(var(--c-accent-ink))]' : outside ? 'text-muted/40' : 'text-ink'}`}
            >
              <span className={`text-[15px] font-semibold ${today && !active ? 'text-accent' : ''}`}>
                {day.getDate()}
              </span>
              <span
                className={`mt-1 h-1.5 w-1.5 rounded-full transition
                  ${hasEntries(day) ? (active ? 'bg-[rgb(var(--c-accent-ink))]' : 'bg-accent') : 'bg-transparent'}`}
                aria-hidden
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Карточка записи в дневнике.
 *
 * Вся карточка — кнопка, открывающая экран блюда: там правятся порции,
 * ингредиенты и время. Поэтому отдельной иконки удаления здесь нет,
 * удаление живёт внутри карточки блюда.
 */
function EntryCard({ entry, onOpen, t }) {
  const macros = [
    { key: 'protein', value: entry.protein },
    { key: 'fat', value: entry.fat },
    { key: 'carbs', value: entry.carbs },
  ];

  return (
    <li>
      <button type="button" onClick={onOpen} className="card flex w-full gap-3 p-3 text-left transition active:scale-[.99]">
        <span className="flex h-[74px] w-[74px] shrink-0 items-center justify-center overflow-hidden rounded-xl2 bg-bg">
          {entry.photo ? (
            <img src={entry.photo} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-[30px]">{entry.emoji ?? '🍽️'}</span>
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-bg px-2 py-0.5 text-[12px] text-muted">
              {entry.grams} {t('common.grams')}
            </span>
            <span className="rounded-md bg-bg px-2 py-0.5 text-[12px] text-muted">{formatTime(entry.createdAt)}</span>
          </span>

          <span className="mt-1 block truncate text-[14px] text-muted">{entry.name}</span>

          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[19px] font-bold text-ink">
              🔥 {entry.calories} {t('common.kcalWord')}
            </span>
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>

          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {macros.map((macro) => {
              const tint = MACRO_TINTS[macro.key];
              return (
                <span key={macro.key} className="flex items-center gap-1 text-[12px] text-muted">
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${tint.badge}`}>
                    {t(`metric.${macro.key}.short`)}
                  </span>
                  {macro.value} {t('common.grams')}
                </span>
              );
            })}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Время записи «11:57». Отсутствующая метка не должна печатать «Invalid Date». */
function formatTime(iso) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return '--:--';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Плавающая кнопка, разворачивающаяся в меню способов добавления. */
function AddButton({ open, onToggle, onPick, t }) {
  const actions = [
    { id: 'camera', icon: '📷', label: t('add.camera') },
    { id: 'gallery', icon: '🖼️', label: t('add.gallery') },
    { id: 'text', icon: '✍️', label: t('add.manual') },
  ];

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={() => onToggle(false)}
          className="fixed inset-0 z-30 animate-fade-in bg-black/30 backdrop-blur-[2px]"
        />
      )}

      <div
        className="fixed right-4 z-40 flex flex-col items-end gap-2"
        style={{ bottom: 'calc(20px + var(--tg-safe-bottom))' }}
      >
        {open &&
          actions.map((action, i) => (
            <button
              key={action.id}
              type="button"
              onClick={() => {
                haptic.light();
                onToggle(false);
                onPick(action.id);
              }}
              className="flex animate-pop-in items-center gap-2.5 rounded-full bg-card py-3 pl-4 pr-5 shadow-card
                         transition active:scale-95"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <span className="text-[20px]">{action.icon}</span>
              <span className="text-[15px] font-semibold text-ink">{action.label}</span>
            </button>
          ))}

        <button
          type="button"
          onClick={() => {
            haptic.medium();
            onToggle(!open);
          }}
          aria-expanded={open}
          className="flex items-center gap-2 rounded-full bg-accent py-4 pl-5 pr-6 text-[rgb(var(--c-accent-ink))]
                     shadow-fab transition active:scale-95"
        >
          <svg
            viewBox="0 0 24 24"
            className={`h-5 w-5 transition-transform duration-200 ${open ? 'rotate-45' : ''}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
          {!open && <span className="text-[15px] font-semibold">{t('common.add')}</span>}
        </button>
      </div>
    </>
  );
}
