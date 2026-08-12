/**
 * Расчёты для экрана статистики.
 *
 * Все функции чистые: на вход дневник и план, на выход числа. Ни рендера,
 * ни хранилища, ни текущей даты изнутри — «сегодня» всегда передаётся явно,
 * иначе тесты начнут падать в полночь.
 *
 * Главное решение здесь — как считать средние. Дни без единой записи в среднее
 * не берём: человек, который вёл дневник три дня из тридцати, не ел в среднем
 * по 200 ккал в день, он просто не записывал. Усреднение по всем дням подряд
 * превращает статистику в ложь, поэтому считаем только по заполненным дням,
 * а сколько их было — показываем отдельно.
 */

import { toNumber, clamp, roundTo, calcHealthScore, sumEntries, addDays } from './calc.js';
import { dayKey } from './date.js';

/** Периоды, которые можно выбрать на экране. */
export const PERIODS = [7, 30, 90];

/**
 * Показатели по каждому дню периода, от старого к новому.
 * Дни без записей остаются в списке с нулями и флагом `empty` — график
 * должен показывать пропуски, а не склеивать их в сплошную линию.
 */
export function dailySeries(diary, { days = 7, today = new Date(), plan = null } = {}) {
  const count = Math.max(1, Math.round(toNumber(days, 7)));
  const series = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    const key = dayKey(date);
    const entries = Array.isArray(diary?.[key]) ? diary[key] : [];
    const totals = sumEntries(entries);

    series.push({
      date,
      key,
      empty: entries.length === 0,
      entries: entries.length,
      calories: Math.round(totals.calories),
      protein: Math.round(totals.protein),
      fat: Math.round(totals.fat),
      carbs: Math.round(totals.carbs),
      quality: entries.length > 0 ? calcHealthScore(entries, plan) : 0,
    });
  }

  return series;
}

/** Средние значения по дням, в которых есть хотя бы одна запись. */
export function averages(series) {
  const filled = (series ?? []).filter((day) => !day.empty);

  if (filled.length === 0) {
    return { calories: 0, protein: 0, fat: 0, carbs: 0, quality: 0, daysCounted: 0, daysTotal: series?.length ?? 0 };
  }

  const sum = filled.reduce(
    (acc, day) => ({
      calories: acc.calories + day.calories,
      protein: acc.protein + day.protein,
      fat: acc.fat + day.fat,
      carbs: acc.carbs + day.carbs,
      quality: acc.quality + day.quality,
    }),
    { calories: 0, protein: 0, fat: 0, carbs: 0, quality: 0 },
  );

  return {
    calories: Math.round(sum.calories / filled.length),
    protein: Math.round(sum.protein / filled.length),
    fat: Math.round(sum.fat / filled.length),
    carbs: Math.round(sum.carbs / filled.length),
    quality: roundTo(sum.quality / filled.length, 1),
    daysCounted: filled.length,
    daysTotal: series.length,
  };
}

/**
 * Доля дней, в которые человек уложился в норму (±10%).
 *
 * Считается только по заполненным дням: пропущенный день — это не провал
 * плана, а отсутствие данных, и записывать его в промахи нечестно.
 */
export function adherence(series, plan, tolerance = 0.1) {
  const goal = toNumber(plan?.calories, 0);
  const filled = (series ?? []).filter((day) => !day.empty);
  if (goal <= 0 || filled.length === 0) return { percent: 0, hit: 0, total: filled.length };

  const low = goal * (1 - tolerance);
  const high = goal * (1 + tolerance);
  const hit = filled.filter((day) => day.calories >= low && day.calories <= high).length;

  return { percent: Math.round((hit / filled.length) * 100), hit, total: filled.length };
}

/**
 * Серия дней подряд с записями, заканчивающаяся сегодня или вчера.
 *
 * Вчера засчитываем намеренно: если человек ещё не завтракал, обнулять его
 * тридцатидневную серию в полночь — худшее, что может сделать трекер.
 */
export function currentStreak(diary, today = new Date()) {
  if (!diary) return 0;

  const hasToday = hasEntries(diary, today);
  let cursor = hasToday ? today : addDays(today, -1);
  if (!hasEntries(diary, cursor)) return 0;

  let streak = 0;
  // Ограничение сверху — защита от бесконечного цикла на битых данных.
  for (let guard = 0; guard < 3650; guard += 1) {
    if (!hasEntries(diary, cursor)) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

/** Самая длинная серия за всю историю дневника. */
export function bestStreak(diary) {
  const keys = Object.keys(diary ?? {})
    .filter((key) => Array.isArray(diary[key]) && diary[key].length > 0)
    .sort();

  if (keys.length === 0) return 0;

  let best = 1;
  let current = 1;

  for (let i = 1; i < keys.length; i += 1) {
    const previous = new Date(`${keys[i - 1]}T00:00:00`);
    const now = new Date(`${keys[i]}T00:00:00`);
    const diffDays = Math.round((now - previous) / 86_400_000);

    if (diffDays === 1) current += 1;
    else current = 1;

    if (current > best) best = current;
  }

  return best;
}

function hasEntries(diary, date) {
  const entries = diary?.[dayKey(date)];
  return Array.isArray(entries) && entries.length > 0;
}

/**
 * Динамика веса по журналу замеров.
 * Журнал может прийти неотсортированным — сортируем сами, а не надеемся.
 */
export function weightTrend(weightLog, { targetKg = null } = {}) {
  const log = (weightLog ?? [])
    .filter((point) => point && Number.isFinite(toNumber(point.kg, NaN)))
    .map((point) => ({ key: String(point.date), kg: toNumber(point.kg, 0) }))
    .sort((a, b) => a.key.localeCompare(b.key));

  if (log.length === 0) return { points: [], start: null, current: null, deltaKg: 0, toGoalKg: null };

  const start = log[0].kg;
  const current = log.at(-1).kg;
  const target = toNumber(targetKg, NaN);

  return {
    points: log,
    start,
    current,
    deltaKg: roundTo(current - start, 1),
    toGoalKg: Number.isFinite(target) ? roundTo(current - target, 1) : null,
  };
}

/**
 * Нормализация ряда для столбчатого графика: доля от максимума, 0..1.
 *
 * За максимум берём наибольшее из фактических значений и цели, чтобы столбик
 * дня с перебором не упирался в потолок и было видно, насколько он выше нормы.
 */
export function chartScale(values, goal = 0) {
  const numbers = (values ?? []).map((value) => Math.max(0, toNumber(value, 0)));
  const peak = Math.max(...numbers, toNumber(goal, 0), 1);
  return {
    peak,
    ratios: numbers.map((value) => clamp(value / peak, 0, 1)),
    goalRatio: clamp(toNumber(goal, 0) / peak, 0, 1),
  };
}

/** Подпись дня для оси графика: «11», «пн» — зависит от длины периода. */
export function axisLabel(date, days, lang = 'ru') {
  const short = { ru: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] };
  if (days <= 7) return (short[lang] ?? short.ru)[date.getDay()];
  return String(date.getDate());
}
