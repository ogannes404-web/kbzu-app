/**
 * Статистика за период.
 *
 * ВАЖНО: экрана статистики оригинала я не видел — на скриншотах и в видео его нет,
 * известно только, что у них есть эндпоинт `meals/statistics`. Поэтому вёрстка
 * здесь своя, а не воспроизведение чужой. Если появятся скриншоты — переделаю.
 *
 * Принцип отображения: показываем ровно то, что человек действительно записал.
 * Пропущенные дни не прячем и в средние не подмешиваем, а честно отмечаем —
 * статистика, которая приукрашивает, бесполезна.
 */

import { useState, useMemo } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { ScreenHeader } from '../components/ScreenHeader.jsx';
import { MACRO_TINTS } from './onboarding/FinishSteps.jsx';
import { HealthBar } from '../components/Ring.jsx';
import {
  PERIODS,
  dailySeries,
  averages,
  adherence,
  currentStreak,
  bestStreak,
  weightTrend,
  chartScale,
  axisLabel,
} from '../lib/stats.js';
import { formatHealthScore, healthScoreEmoji, roundTo } from '../lib/calc.js';
import { pluralRu } from '../lib/i18n.js';
import { useBackButton } from '../lib/tgHooks.js';
import { haptic } from '../lib/tg.js';

export function Stats({ onClose }) {
  const { state, t, lang, plan } = useApp();
  const [days, setDays] = useState(7);

  useBackButton(onClose);

  const series = useMemo(
    () => dailySeries(state.diary, { days, today: new Date(), plan }),
    [state.diary, days, plan],
  );

  const avg = useMemo(() => averages(series), [series]);
  const hit = useMemo(() => adherence(series, plan), [series, plan]);
  const streak = useMemo(() => currentStreak(state.diary), [state.diary]);
  const best = useMemo(() => bestStreak(state.diary), [state.diary]);
  const weight = useMemo(
    () => weightTrend(state.weightLog, { targetKg: state.profile?.targetWeightKg }),
    [state.weightLog, state.profile?.targetWeightKg],
  );

  const scale = chartScale(series.map((day) => day.calories), plan?.calories ?? 0);

  return (
    <div className="min-h-full bg-bg pb-10">
      <ScreenHeader title={t('stats.title')} onClose={onClose} />

      <div className="space-y-3 px-4">
        {/* ── Переключатель периода ────────────────────────── */}
        <div className="flex gap-1.5 rounded-full bg-card p-1.5 shadow-card">
          {PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => {
                haptic.select();
                setDays(period);
              }}
              className={`flex-1 rounded-full py-2 text-[14px] font-semibold transition ${
                days === period ? 'bg-accent text-[rgb(var(--c-accent-ink))]' : 'text-muted'
              }`}
            >
              {t('stats.days', { n: period })}
            </button>
          ))}
        </div>

        {avg.daysCounted === 0 ? (
          <section className="card p-8 text-center">
            <p className="text-[40px]">📊</p>
            <p className="mt-3 text-[16px] font-semibold text-ink">{t('stats.emptyTitle')}</p>
            <p className="mt-1 text-[14px] leading-snug text-muted">{t('stats.emptyHint')}</p>
          </section>
        ) : (
          <>
            {/* ── График калорий ──────────────────────────── */}
            <section className="card p-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[17px] font-bold text-ink">{t('stats.calories')}</h2>
                <p className="text-[13px] text-muted">
                  {t('stats.average')} <span className="font-bold text-ink">{avg.calories}</span>
                </p>
              </div>

              <CaloriesChart series={series} scale={scale} days={days} lang={lang} goal={plan?.calories ?? 0} />

              <p className="mt-3 text-[12px] leading-snug text-muted">
                {t('stats.countedDays', { counted: avg.daysCounted, total: avg.daysTotal })}
              </p>
            </section>

            {/* ── Попадание в норму ───────────────────────── */}
            <section className="card p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-bold text-ink">{t('stats.adherence')}</h2>
                <span className="text-[22px] font-bold text-accent">{hit.percent}%</span>
              </div>
              <p className="mt-1 text-[13px] text-muted">
                {t('stats.adherenceHint', { hit: hit.hit, total: hit.total })}
              </p>
            </section>

            {/* ── Средние БЖУ ─────────────────────────────── */}
            <section className="card p-4">
              <h2 className="text-[17px] font-bold text-ink">{t('stats.macros')}</h2>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {['protein', 'fat', 'carbs'].map((key) => {
                  const tint = MACRO_TINTS[key];
                  return (
                    <div key={key} className={`rounded-xl2 p-3 ${tint.card}`}>
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${tint.badge}`}>
                        {t(`metric.${key}.short`)}
                      </span>
                      <p className="mt-2 text-[12px] text-muted">{t(`metric.${key}`)}</p>
                      <p className="text-[19px] font-bold text-ink">
                        {avg[key]} <span className="text-[12px] font-normal text-muted">{t('common.grams')}</span>
                      </p>
                      <p className="text-[11px] text-muted">
                        {t('stats.ofGoal', { n: plan?.[key] ?? 0 })}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ── Полезность ──────────────────────────────── */}
            <section className="card p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[17px] font-bold text-ink">💗 {t('home.health')}</h2>
                <span className="flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-bold text-[rgb(var(--c-accent-ink))]">
                  {formatHealthScore(avg.quality)}/10 <span aria-hidden>{healthScoreEmoji(avg.quality)}</span>
                </span>
              </div>
              <HealthBar value={avg.quality} goal={10} />
              <p className="mt-2 text-[12px] text-muted">{t('stats.healthHint')}</p>
            </section>
          </>
        )}

        {/* ── Серия дней ──────────────────────────────────── */}
        <section className="card flex items-center gap-4 p-4">
          <span className="text-[34px]">{streak > 0 ? '🔥' : '🌱'}</span>
          <div className="flex-1">
            <p className="text-[17px] font-bold text-ink">
              {lang === 'ru'
                ? `${streak} ${pluralRu(streak, 'день', 'дня', 'дней')} ${t('stats.streakDays')}`
                : t('stats.streak', { n: streak })}
            </p>
            <p className="text-[13px] text-muted">{t('stats.bestStreak', { n: best })}</p>
          </div>
        </section>

        {/* ── Динамика веса ───────────────────────────────── */}
        <section className="card p-4">
          <h2 className="text-[17px] font-bold text-ink">{t('stats.weight')}</h2>

          {weight.points.length < 2 ? (
            <p className="mt-2 text-[13px] leading-snug text-muted">{t('stats.weightHint')}</p>
          ) : (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[28px] font-bold text-ink">{roundTo(weight.current, 1)} кг</span>
                <span className={`text-[15px] font-semibold ${weight.deltaKg <= 0 ? 'text-success' : 'text-fat'}`}>
                  {weight.deltaKg > 0 ? '+' : ''}
                  {weight.deltaKg} кг
                </span>
              </div>
              <WeightChart points={weight.points} />
              {weight.toGoalKg !== null && Math.abs(weight.toGoalKg) > 0.05 && (
                <p className="mt-2 text-[13px] text-muted">
                  {t('stats.toGoal', { n: Math.abs(weight.toGoalKg) })}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/**
 * Столбчатый график калорий с отметкой нормы.
 * Пустые дни рисуем полупрозрачной заглушкой — так видно пропуск, а не ноль.
 */
function CaloriesChart({ series, scale, days, lang, goal }) {
  return (
    <div className="mt-4">
      <div className="relative flex h-[130px] items-end gap-[3px]">
        {goal > 0 && (
          <div
            className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-muted/40"
            style={{ bottom: `${scale.goalRatio * 100}%` }}
          />
        )}

        {series.map((day, index) => {
          const over = goal > 0 && day.calories > goal * 1.1;
          return (
            <div key={day.key} className="flex flex-1 flex-col justify-end" style={{ height: '100%' }}>
              <div
                title={`${day.calories} ккал`}
                className={`w-full rounded-t-[3px] transition-all ${
                  day.empty ? 'bg-hair' : over ? 'bg-fat' : 'bg-accent'
                }`}
                style={{ height: day.empty ? '3px' : `${Math.max(scale.ratios[index] * 100, 2)}%` }}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-1.5 flex gap-[3px]">
        {series.map((day, index) => (
          <span key={day.key} className="flex-1 text-center text-[10px] text-muted">
            {/* На длинных периодах подписываем не каждый день, иначе всё сольётся. */}
            {days <= 7 || index % Math.ceil(days / 6) === 0 ? axisLabel(day.date, days, lang) : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Линия веса. Рисуем сами: подключать библиотеку графиков ради одной линии незачем. */
function WeightChart({ points }) {
  const width = 300;
  const height = 90;

  const values = points.map((point) => point.kg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const coords = points.map((point, index) => {
    const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * width;
    const y = height - ((point.kg - min) / span) * (height - 16) - 8;
    return [x, y];
  });

  const line = coords.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="weight-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(var(--c-accent))" stopOpacity="0.25" />
          <stop offset="100%" stopColor="rgb(var(--c-accent))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#weight-fill)" />
      <path d={line} fill="none" stroke="rgb(var(--c-accent))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {coords.map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r="3" fill="rgb(var(--c-accent))" />
      ))}
    </svg>
  );
}
