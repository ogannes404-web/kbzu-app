import { describe, it, expect } from 'vitest';
import {
  dailySeries,
  averages,
  adherence,
  currentStreak,
  bestStreak,
  weightTrend,
  chartScale,
  axisLabel,
} from './stats.js';

const TODAY = new Date(2026, 7, 11); // 11 августа 2026

const meal = (calories, quality = 7) => ({
  calories,
  protein: Math.round(calories / 20),
  fat: Math.round(calories / 40),
  carbs: Math.round(calories / 10),
  quality,
});

/** Дневник: ключ — YYYY-MM-DD, значение — список блюд. */
const DIARY = {
  '2026-08-11': [meal(800), meal(700)],
  '2026-08-10': [meal(1500)],
  '2026-08-09': [meal(2000)],
  // 8 августа пропущен
  '2026-08-07': [meal(1000)],
};

const PLAN = { calories: 2000, protein: 150, fat: 60, carbs: 200 };

describe('dailySeries', () => {
  it('отдаёт ряд нужной длины от старого к новому', () => {
    const series = dailySeries(DIARY, { days: 7, today: TODAY });
    expect(series).toHaveLength(7);
    expect(series[0].key).toBe('2026-08-05');
    expect(series.at(-1).key).toBe('2026-08-11');
  });

  it('считает суммы по дню', () => {
    const series = dailySeries(DIARY, { days: 7, today: TODAY });
    expect(series.at(-1).calories).toBe(1500);
    expect(series.at(-1).entries).toBe(2);
  });

  it('пустые дни помечает флагом, а не выкидывает', () => {
    const series = dailySeries(DIARY, { days: 7, today: TODAY });
    const missing = series.find((day) => day.key === '2026-08-08');
    expect(missing.empty).toBe(true);
    expect(missing.calories).toBe(0);
  });

  it('пустой дневник не роняет расчёт', () => {
    const series = dailySeries({}, { days: 7, today: TODAY });
    expect(series).toHaveLength(7);
    expect(series.every((day) => day.empty)).toBe(true);
  });

  it('переживает мусор вместо дневника', () => {
    expect(dailySeries(null, { days: 3, today: TODAY })).toHaveLength(3);
    expect(dailySeries('еда', { days: 3, today: TODAY })).toHaveLength(3);
  });

  it('нулевой и отрицательный период дают хотя бы один день', () => {
    expect(dailySeries(DIARY, { days: 0, today: TODAY })).toHaveLength(1);
    expect(dailySeries(DIARY, { days: -10, today: TODAY })).toHaveLength(1);
  });
});

describe('averages', () => {
  it('считает среднее только по заполненным дням', () => {
    const series = dailySeries(DIARY, { days: 7, today: TODAY });
    const result = averages(series);
    // (1500 + 1500 + 2000 + 1000) / 4
    expect(result.calories).toBe(1500);
    expect(result.daysCounted).toBe(4);
    expect(result.daysTotal).toBe(7);
  });

  it('пустые дни не занижают среднее', () => {
    const dense = averages(dailySeries({ '2026-08-11': [meal(2000)] }, { days: 30, today: TODAY }));
    expect(dense.calories).toBe(2000);
    expect(dense.daysCounted).toBe(1);
  });

  it('совсем пустой период даёт нули, а не деление на ноль', () => {
    const result = averages(dailySeries({}, { days: 7, today: TODAY }));
    expect(result.calories).toBe(0);
    expect(result.daysCounted).toBe(0);
  });

  it('не падает на пустом входе', () => {
    expect(averages(null).calories).toBe(0);
    expect(averages([]).daysCounted).toBe(0);
  });
});

describe('adherence', () => {
  it('считает попадания в норму ±10%', () => {
    const series = dailySeries({ '2026-08-11': [meal(2000)], '2026-08-10': [meal(1000)] }, { days: 7, today: TODAY });
    const result = adherence(series, PLAN);
    expect(result.total).toBe(2);
    expect(result.hit).toBe(1);
    expect(result.percent).toBe(50);
  });

  it('границы диапазона засчитываются', () => {
    const series = dailySeries({ '2026-08-11': [meal(1800)], '2026-08-10': [meal(2200)] }, { days: 3, today: TODAY });
    expect(adherence(series, PLAN).hit).toBe(2);
  });

  it('пропущенные дни не считаются промахами', () => {
    const series = dailySeries({ '2026-08-11': [meal(2000)] }, { days: 30, today: TODAY });
    expect(adherence(series, PLAN)).toMatchObject({ percent: 100, total: 1 });
  });

  it('без плана и на пустом периоде возвращает нули', () => {
    const series = dailySeries(DIARY, { days: 7, today: TODAY });
    expect(adherence(series, null).percent).toBe(0);
    expect(adherence(series, { calories: 0 }).percent).toBe(0);
    expect(adherence([], PLAN).percent).toBe(0);
  });
});

describe('currentStreak', () => {
  it('считает серию, заканчивающуюся сегодня', () => {
    expect(currentStreak(DIARY, TODAY)).toBe(3); // 9, 10, 11 августа
  });

  it('вчерашняя запись серию не обрывает', () => {
    const diary = { '2026-08-10': [meal(1500)], '2026-08-09': [meal(1500)] };
    expect(currentStreak(diary, TODAY)).toBe(2);
  });

  it('позавчерашняя — обрывает', () => {
    expect(currentStreak({ '2026-08-09': [meal(1500)] }, TODAY)).toBe(0);
  });

  it('пустой дневник даёт 0', () => {
    expect(currentStreak({}, TODAY)).toBe(0);
    expect(currentStreak(null, TODAY)).toBe(0);
  });

  it('день с пустым списком блюд не считается', () => {
    expect(currentStreak({ '2026-08-11': [] }, TODAY)).toBe(0);
  });

  it('длинная непрерывная серия не зацикливается', () => {
    const diary = {};
    for (let i = 0; i < 400; i += 1) {
      const date = new Date(2026, 7, 11 - i);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      diary[key] = [meal(1500)];
    }
    expect(currentStreak(diary, TODAY)).toBe(400);
  });
});

describe('bestStreak', () => {
  it('находит самую длинную серию', () => {
    expect(bestStreak(DIARY)).toBe(3);
  });

  it('одиночные дни дают 1', () => {
    expect(bestStreak({ '2026-08-01': [meal(100)], '2026-08-05': [meal(100)] })).toBe(1);
  });

  it('пустой дневник даёт 0', () => {
    expect(bestStreak({})).toBe(0);
    expect(bestStreak(null)).toBe(0);
  });

  it('дни без блюд игнорируются', () => {
    expect(bestStreak({ '2026-08-01': [], '2026-08-02': [] })).toBe(0);
  });
});

describe('weightTrend', () => {
  const log = [
    { date: '2026-08-01', kg: 90 },
    { date: '2026-08-11', kg: 87.5 },
    { date: '2026-08-06', kg: 89 },
  ];

  it('сортирует журнал и считает изменение', () => {
    const trend = weightTrend(log, { targetKg: 81 });
    expect(trend.start).toBe(90);
    expect(trend.current).toBe(87.5);
    expect(trend.deltaKg).toBe(-2.5);
    expect(trend.toGoalKg).toBe(6.5);
  });

  it('пустой журнал не роняет расчёт', () => {
    expect(weightTrend([])).toMatchObject({ points: [], start: null, deltaKg: 0 });
    expect(weightTrend(null).current).toBe(null);
  });

  it('битые замеры отбрасываются', () => {
    const trend = weightTrend([{ date: '2026-08-01', kg: 'абв' }, { date: '2026-08-02', kg: 88 }]);
    expect(trend.points).toHaveLength(1);
    expect(trend.current).toBe(88);
  });

  it('без цели расстояние до неё не считается', () => {
    expect(weightTrend(log).toGoalKg).toBe(null);
  });

  it('один замер даёт нулевую динамику', () => {
    expect(weightTrend([{ date: '2026-08-01', kg: 90 }]).deltaKg).toBe(0);
  });
});

describe('chartScale', () => {
  it('нормализует по максимуму ряда', () => {
    const { ratios, peak } = chartScale([500, 1000, 250]);
    expect(peak).toBe(1000);
    expect(ratios).toEqual([0.5, 1, 0.25]);
  });

  it('учитывает цель, если она выше значений', () => {
    const { peak, goalRatio } = chartScale([500, 800], 2000);
    expect(peak).toBe(2000);
    expect(goalRatio).toBe(1);
  });

  it('перебор над целью виден: столбик выше отметки нормы', () => {
    const { ratios, goalRatio } = chartScale([3000], 2000);
    expect(ratios[0]).toBe(1);
    expect(goalRatio).toBeCloseTo(0.667, 2);
  });

  it('пустой ряд и нули не дают деления на ноль', () => {
    expect(chartScale([]).peak).toBe(1);
    expect(chartScale([0, 0]).ratios).toEqual([0, 0]);
    expect(chartScale(null).peak).toBe(1);
  });

  it('отрицательные значения считаются нулями', () => {
    expect(chartScale([-500, 500]).ratios).toEqual([0, 1]);
  });
});

describe('axisLabel', () => {
  it('короткий период — день недели', () => {
    expect(axisLabel(new Date(2026, 7, 11), 7)).toBe('вт');
  });

  it('длинный период — число месяца', () => {
    expect(axisLabel(new Date(2026, 7, 11), 30)).toBe('11');
  });

  it('английская локаль', () => {
    expect(axisLabel(new Date(2026, 7, 11), 7, 'en')).toBe('Tu');
  });
});
