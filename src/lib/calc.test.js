import { describe, it, expect } from 'vitest';
import {
  SEX,
  ACTIVITY,
  GOAL_TYPE,
  LIMITS,
  KCAL_PER_KG,
  toNumber,
  clamp,
  calcBMR,
  calcTDEE,
  calcAge,
  daysBetween,
  addDays,
  startOfDay,
  paceToDate,
  dateToPace,
  calcDailyDeficit,
  calcTargetCalories,
  calcMacros,
  calcPlan,
  sumEntries,
  calcRemaining,
  calcProgress,
  calcHealthScore,
  scaleByGrams,
  roundTo,
} from './calc.js';

/** Эталон со скриншотов оригинала: М, 25 лет, 180 см, 90 кг, лёгкая активность. */
const TODAY = new Date(2026, 7, 11); // 11 августа 2026
const REFERENCE_PROFILE = {
  sex: SEX.MALE,
  birthDate: new Date(2001, 7, 1), // август 2001 → 25 полных лет на 11.08.2026
  heightCm: 180,
  weightKg: 90,
  targetWeightKg: 81,
  activity: ACTIVITY.LIGHT,
  targetDate: new Date(2027, 0, 19), // 19.01.2027
};

describe('toNumber', () => {
  it('пропускает конечные числа', () => {
    expect(toNumber(42)).toBe(42);
    expect(toNumber(-3.5)).toBe(-3.5);
    expect(toNumber(0)).toBe(0);
  });

  it('разбирает строки, в том числе с запятой', () => {
    expect(toNumber('12')).toBe(12);
    expect(toNumber('1,5')).toBe(1.5);
    expect(toNumber('  7  ')).toBe(7);
  });

  it('отдаёт fallback на мусоре', () => {
    expect(toNumber(NaN, 5)).toBe(5);
    expect(toNumber(Infinity, 5)).toBe(5);
    expect(toNumber(-Infinity, 5)).toBe(5);
    expect(toNumber('abc', 5)).toBe(5);
    expect(toNumber(null, 5)).toBe(5);
    expect(toNumber(undefined, 5)).toBe(5);
    expect(toNumber({}, 5)).toBe(5);
    expect(toNumber([], 5)).toBe(5);
  });
});

describe('clamp', () => {
  it('зажимает в границы', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(50, 0, 10)).toBe(10);
  });

  it('мусор превращает в нижнюю границу', () => {
    expect(clamp(NaN, 3, 10)).toBe(3);
    expect(clamp('abc', 3, 10)).toBe(3);
  });

  it('переживает бесконечности', () => {
    expect(clamp(Number.MAX_VALUE, 0, 10)).toBe(10);
    expect(clamp(Infinity, 0, 10)).toBe(0); // Infinity не конечен → fallback = min
  });
});

describe('calcBMR', () => {
  it('считает эталонный случай', () => {
    expect(calcBMR({ sex: SEX.MALE, weightKg: 90, heightCm: 180, ageYears: 25 })).toBe(1905);
  });

  it('учитывает пол', () => {
    const base = { weightKg: 70, heightCm: 170, ageYears: 30 };
    const male = calcBMR({ ...base, sex: SEX.MALE });
    const female = calcBMR({ ...base, sex: SEX.FEMALE });
    const other = calcBMR({ ...base, sex: SEX.OTHER });
    expect(male - female).toBe(166);
    expect(other).toBeGreaterThan(female);
    expect(other).toBeLessThan(male);
  });

  it('нули зажимает в нижние границы и остаётся положительным', () => {
    const bmr = calcBMR({ sex: SEX.MALE, weightKg: 0, heightCm: 0, ageYears: 0 });
    // 10·30 + 6.25·100 − 5·14 + 5
    expect(bmr).toBe(860);
    expect(bmr).toBeGreaterThan(0);
  });

  it('отрицательные значения зажимает так же, как нули', () => {
    expect(calcBMR({ sex: SEX.MALE, weightKg: -90, heightCm: -180, ageYears: -25 })).toBe(860);
  });

  it('не улетает на гигантских числах', () => {
    const bmr = calcBMR({
      sex: SEX.MALE,
      weightKg: 1e9,
      heightCm: Number.MAX_SAFE_INTEGER,
      ageYears: 1e6,
    });
    // 10·300 + 6.25·250 − 5·100 + 5 = 4067.5 → 4068
    expect(bmr).toBe(4068);
    expect(Number.isFinite(bmr)).toBe(true);
  });

  it('не падает на пустом объекте', () => {
    expect(Number.isFinite(calcBMR({}))).toBe(true);
  });
});

describe('calcTDEE', () => {
  it('применяет множитель активности', () => {
    expect(calcTDEE({ bmr: 1905, activity: ACTIVITY.LIGHT })).toBe(2619);
    expect(calcTDEE({ bmr: 2000, activity: ACTIVITY.MINIMAL })).toBe(2400);
    expect(calcTDEE({ bmr: 2000, activity: ACTIVITY.VERY_HIGH })).toBe(3800);
  });

  it('неизвестный уровень → минимальный множитель', () => {
    expect(calcTDEE({ bmr: 2000, activity: 'нет такого' })).toBe(2400);
    expect(calcTDEE({ bmr: 2000, activity: undefined })).toBe(2400);
  });

  it('отрицательный и нулевой BMR дают 0', () => {
    expect(calcTDEE({ bmr: -500, activity: ACTIVITY.LIGHT })).toBe(0);
    expect(calcTDEE({ bmr: 0, activity: ACTIVITY.LIGHT })).toBe(0);
    expect(calcTDEE({ bmr: NaN, activity: ACTIVITY.LIGHT })).toBe(0);
  });
});

describe('calcAge', () => {
  it('считает полные годы', () => {
    expect(calcAge(new Date(2001, 7, 1), TODAY)).toBe(25);
  });

  it('не засчитывает год до дня рождения', () => {
    expect(calcAge(new Date(2001, 7, 12), TODAY)).toBe(24);
    expect(calcAge(new Date(2001, 8, 1), TODAY)).toBe(24);
  });

  it('засчитывает ровно в день рождения', () => {
    expect(calcAge(new Date(2001, 7, 11), TODAY)).toBe(25);
  });

  it('дата из будущего → 0, а не отрицательный возраст', () => {
    expect(calcAge(new Date(2030, 0, 1), TODAY)).toBe(0);
  });

  it('битая дата → 0', () => {
    expect(calcAge('не дата', TODAY)).toBe(0);
    expect(calcAge(null, TODAY)).toBe(0);
  });
});

describe('daysBetween', () => {
  it('считает эталонный интервал 11.08.2026 → 19.01.2027', () => {
    expect(daysBetween(TODAY, new Date(2027, 0, 19))).toBe(161);
  });

  it('одна и та же дата → 1 день, а не 0 (защита от деления на ноль)', () => {
    expect(daysBetween(TODAY, TODAY)).toBe(1);
  });

  it('дата в прошлом → 1', () => {
    expect(daysBetween(TODAY, new Date(2020, 0, 1))).toBe(1);
  });

  it('игнорирует время суток', () => {
    const morning = new Date(2026, 7, 11, 6, 0);
    const night = new Date(2026, 7, 12, 23, 59);
    expect(daysBetween(morning, night)).toBe(1);
  });

  it('битые даты не роняют функцию', () => {
    expect(daysBetween('мусор', TODAY)).toBe(1);
  });
});

describe('paceToDate / dateToPace', () => {
  it('темп 0.4 кг/нед на 9 кг даёт ~161 день', () => {
    const date = paceToDate({
      currentWeightKg: 90,
      targetWeightKg: 81,
      paceKgPerWeek: 0.4,
      from: TODAY,
    });
    expect(daysBetween(TODAY, date)).toBe(158); // ceil(9 / 0.4 · 7)
  });

  it('обратная функция возвращает исходный темп', () => {
    const date = paceToDate({ currentWeightKg: 90, targetWeightKg: 81, paceKgPerWeek: 0.4, from: TODAY });
    expect(dateToPace({ currentWeightKg: 90, targetWeightKg: 81, targetDate: date, from: TODAY })).toBe(0.4);
  });

  it('эталонная дата со скриншота даёт 0.4 кг/нед', () => {
    expect(
      dateToPace({
        currentWeightKg: 90,
        targetWeightKg: 81,
        targetDate: new Date(2027, 0, 19),
        from: TODAY,
      }),
    ).toBe(0.4);
  });

  it('цель равна текущему весу → завтра, без Infinity', () => {
    const date = paceToDate({ currentWeightKg: 80, targetWeightKg: 80, paceKgPerWeek: 0.4, from: TODAY });
    expect(daysBetween(TODAY, date)).toBe(1);
    expect(dateToPace({ currentWeightKg: 80, targetWeightKg: 80, targetDate: date, from: TODAY })).toBe(
      LIMITS.paceKgPerWeek.min,
    );
  });

  it('нулевой и отрицательный темп зажимаются в минимум', () => {
    const zero = paceToDate({ currentWeightKg: 90, targetWeightKg: 89, paceKgPerWeek: 0, from: TODAY });
    const negative = paceToDate({ currentWeightKg: 90, targetWeightKg: 89, paceKgPerWeek: -5, from: TODAY });
    expect(daysBetween(TODAY, zero)).toBe(70); // 1 кг при 0.1 кг/нед
    expect(daysBetween(TODAY, negative)).toBe(70);
  });

  it('набор веса считается так же, как сброс', () => {
    const date = paceToDate({ currentWeightKg: 60, targetWeightKg: 65, paceKgPerWeek: 0.5, from: TODAY });
    expect(daysBetween(TODAY, date)).toBe(70);
  });

  it('слишком близкая дата не даёт темп выше максимума', () => {
    expect(
      dateToPace({
        currentWeightKg: 120,
        targetWeightKg: 70,
        targetDate: addDays(TODAY, 1),
        from: TODAY,
      }),
    ).toBe(LIMITS.paceKgPerWeek.max);
  });
});

describe('calcDailyDeficit', () => {
  it('считает эталонный дефицит', () => {
    expect(calcDailyDeficit({ currentWeightKg: 90, targetWeightKg: 81, days: 161 })).toBe(431);
  });

  it('цель равна весу → нулевой дефицит', () => {
    expect(calcDailyDeficit({ currentWeightKg: 80, targetWeightKg: 80, days: 100 })).toBe(0);
  });

  it('набор веса даёт отрицательный дефицит (профицит)', () => {
    expect(calcDailyDeficit({ currentWeightKg: 60, targetWeightKg: 70, days: 200 })).toBeLessThan(0);
  });

  it('нулевые и отрицательные дни не дают деления на ноль', () => {
    const zero = calcDailyDeficit({ currentWeightKg: 90, targetWeightKg: 81, days: 0 });
    const negative = calcDailyDeficit({ currentWeightKg: 90, targetWeightKg: 81, days: -10 });
    expect(zero).toBe(LIMITS.dailyDeficit);
    expect(negative).toBe(LIMITS.dailyDeficit);
  });

  it('экстремальная цель зажимается предельным дефицитом', () => {
    expect(calcDailyDeficit({ currentWeightKg: 300, targetWeightKg: 30, days: 30 })).toBe(LIMITS.dailyDeficit);
    expect(calcDailyDeficit({ currentWeightKg: 30, targetWeightKg: 300, days: 30 })).toBe(-LIMITS.dailyDeficit);
  });

  it('огромные значения остаются конечными', () => {
    const value = calcDailyDeficit({ currentWeightKg: 1e12, targetWeightKg: 0, days: 1e-9 });
    expect(Number.isFinite(value)).toBe(true);
    expect(Math.abs(value)).toBeLessThanOrEqual(LIMITS.dailyDeficit);
  });

  it('согласован с константой KCAL_PER_KG', () => {
    // Сбросить 1 кг ровно за KCAL_PER_KG дней — это дефицит в 1 ккал/день.
    expect(calcDailyDeficit({ currentWeightKg: 81, targetWeightKg: 80, days: KCAL_PER_KG })).toBe(1);
    // И обратная проверка: дефицит равен delta·KCAL_PER_KG/days для любого срока.
    for (const days of [30, 100, 161, 365]) {
      const expected = Math.round((9 * KCAL_PER_KG) / days);
      expect(calcDailyDeficit({ currentWeightKg: 90, targetWeightKg: 81, days })).toBe(
        Math.min(expected, LIMITS.dailyDeficit),
      );
    }
  });
});

describe('calcTargetCalories', () => {
  it('считает эталонную норму', () => {
    expect(calcTargetCalories({ tdee: 2619, dailyDeficit: 431, sex: SEX.MALE })).toBe(2188);
  });

  it('не опускается ниже безопасного минимума по полу', () => {
    expect(calcTargetCalories({ tdee: 1600, dailyDeficit: 1100, sex: SEX.MALE })).toBe(1500);
    expect(calcTargetCalories({ tdee: 1600, dailyDeficit: 1100, sex: SEX.FEMALE })).toBe(1200);
    expect(calcTargetCalories({ tdee: 1600, dailyDeficit: 1100, sex: SEX.OTHER })).toBe(1350);
  });

  it('неизвестный пол использует нейтральный минимум', () => {
    expect(calcTargetCalories({ tdee: 0, dailyDeficit: 0, sex: 'нет такого' })).toBe(1350);
  });

  it('не превышает верхний предел', () => {
    expect(calcTargetCalories({ tdee: 99999, dailyDeficit: -5000, sex: SEX.MALE })).toBe(LIMITS.calories.max);
  });

  it('мусор на входе даёт валидное число', () => {
    const value = calcTargetCalories({ tdee: NaN, dailyDeficit: undefined, sex: SEX.MALE });
    expect(value).toBe(1500);
  });
});

describe('calcMacros', () => {
  it('считает эталонные БЖУ', () => {
    expect(calcMacros({ calories: 2188, weightKg: 90 })).toEqual({ protein: 158, fat: 68, carbs: 236 });
  });

  it('сумма макросов сходится с калорийностью (±4 ккал округления)', () => {
    const { protein, fat, carbs } = calcMacros({ calories: 2188, weightKg: 90 });
    const kcal = protein * 4 + fat * 9 + carbs * 4;
    expect(Math.abs(kcal - 2188)).toBeLessThanOrEqual(4);
  });

  it('нулевая калорийность обнуляет все макросы', () => {
    expect(calcMacros({ calories: 0, weightKg: 90 })).toEqual({ protein: 0, fat: 0, carbs: 0 });
  });

  it('отрицательная калорийность ведёт себя как нулевая', () => {
    expect(calcMacros({ calories: -5000, weightKg: 90 })).toEqual({ protein: 0, fat: 0, carbs: 0 });
  });

  it('если белок с жиром перекрывают норму — ужимаются, углеводы в 0', () => {
    const result = calcMacros({ calories: 1000, weightKg: 200 });
    expect(result.carbs).toBe(0);
    expect(result.protein).toBeLessThan(Math.round(1.75 * 200));
    expect(result.fat).toBeLessThan(Math.round(0.75 * 200));
    expect(result.protein * 4 + result.fat * 9).toBeLessThanOrEqual(1000);
  });

  it('углеводы никогда не отрицательные', () => {
    for (const calories of [0, 100, 500, 900, 1200, 1500]) {
      expect(calcMacros({ calories, weightKg: 300 }).carbs).toBeGreaterThanOrEqual(0);
    }
  });

  it('гигантские значения остаются конечными и зажатыми', () => {
    const result = calcMacros({ calories: 1e9, weightKg: 1e9 });
    expect(Number.isFinite(result.protein)).toBe(true);
    expect(Number.isFinite(result.carbs)).toBe(true);
    expect(result.protein).toBe(Math.round(1.75 * LIMITS.weightKg.max));
  });
});

describe('calcPlan', () => {
  it('воспроизводит план со скриншота один в один', () => {
    const plan = calcPlan(REFERENCE_PROFILE, TODAY);
    expect(plan.ageYears).toBe(25);
    expect(plan.bmr).toBe(1905);
    expect(plan.tdee).toBe(2619);
    expect(plan.days).toBe(161);
    expect(plan.dailyDeficit).toBe(431);
    expect(plan.calories).toBe(2188);
    expect(plan.protein).toBe(158);
    expect(plan.fat).toBe(68);
    expect(plan.carbs).toBe(236);
    expect(plan.paceKgPerWeek).toBe(0.4);
    expect(plan.weightDeltaKg).toBe(9);
  });

  it('без целевой даты берёт темп по умолчанию', () => {
    const { targetDate, ...rest } = REFERENCE_PROFILE;
    const plan = calcPlan(rest, TODAY);
    expect(plan.days).toBe(158);
    expect(plan.calories).toBeGreaterThan(0);
  });

  it('пустой профиль не роняет расчёт', () => {
    const plan = calcPlan({}, TODAY);
    expect(Number.isFinite(plan.calories)).toBe(true);
    expect(plan.calories).toBeGreaterThanOrEqual(LIMITS.calories.min);
    expect(plan.protein).toBeGreaterThanOrEqual(0);
  });

  it('профиль из мусора даёт валидные числа', () => {
    const plan = calcPlan(
      {
        sex: 'кот',
        birthDate: 'вчера',
        heightCm: '-999',
        weightKg: NaN,
        targetWeightKg: Infinity,
        activity: null,
      },
      TODAY,
    );
    expect(Number.isFinite(plan.calories)).toBe(true);
    expect(Number.isFinite(plan.protein)).toBe(true);
    expect(Number.isFinite(plan.fat)).toBe(true);
    expect(Number.isFinite(plan.carbs)).toBe(true);
  });

  it('удержание веса: норма равна расходу, без дефицита и срока', () => {
    const plan = calcPlan({ ...REFERENCE_PROFILE, goalType: GOAL_TYPE.MAINTAIN }, TODAY);
    expect(plan.goalType).toBe(GOAL_TYPE.MAINTAIN);
    expect(plan.dailyDeficit).toBe(0);
    expect(plan.calories).toBe(plan.tdee);
    expect(plan.targetDate).toBe(null);
    expect(plan.days).toBe(null);
    expect(plan.paceKgPerWeek).toBe(0);
    expect(plan.weightDeltaKg).toBe(0);
  });

  it('удержание не зависит от целевого веса в анкете', () => {
    const a = calcPlan({ ...REFERENCE_PROFILE, goalType: GOAL_TYPE.MAINTAIN, targetWeightKg: 60 }, TODAY);
    const b = calcPlan({ ...REFERENCE_PROFILE, goalType: GOAL_TYPE.MAINTAIN, targetWeightKg: 120 }, TODAY);
    expect(a.calories).toBe(b.calories);
  });

  it('удержание всё равно даёт полноценные БЖУ', () => {
    const plan = calcPlan({ ...REFERENCE_PROFILE, goalType: GOAL_TYPE.MAINTAIN }, TODAY);
    expect(plan.protein).toBe(158);
    expect(plan.fat).toBe(68);
    expect(plan.carbs).toBeGreaterThan(0);
  });

  it('без явной цели тип выводится из весов', () => {
    expect(calcPlan(REFERENCE_PROFILE, TODAY).goalType).toBe(GOAL_TYPE.LOSE);
    expect(calcPlan({ ...REFERENCE_PROFILE, targetWeightKg: 95, targetDate: null }, TODAY).goalType).toBe(
      GOAL_TYPE.GAIN,
    );
  });

  it('пересчёт от того же профиля стабилен', () => {
    const a = calcPlan(REFERENCE_PROFILE, TODAY);
    const b = calcPlan(REFERENCE_PROFILE, TODAY);
    expect(a).toEqual(b);
  });
});

describe('sumEntries', () => {
  const entries = [
    { calories: 300, protein: 20, fat: 10, carbs: 30 },
    { calories: 150.4, protein: 5.2, fat: 3.1, carbs: 20.9 },
  ];

  it('складывает записи', () => {
    expect(sumEntries(entries)).toEqual({
      calories: 450.4,
      protein: 25.2,
      fat: 13.1,
      carbs: 50.9,
    });
  });

  it('пустой список и не-массив дают нули', () => {
    expect(sumEntries([])).toEqual({ calories: 0, protein: 0, fat: 0, carbs: 0 });
    expect(sumEntries(null)).toEqual({ calories: 0, protein: 0, fat: 0, carbs: 0 });
    expect(sumEntries('еда')).toEqual({ calories: 0, protein: 0, fat: 0, carbs: 0 });
  });

  it('битые записи пропускаются, а не ломают сумму', () => {
    expect(sumEntries([null, undefined, 'блюдо', 42, { calories: 100 }])).toEqual({
      calories: 100,
      protein: 0,
      fat: 0,
      carbs: 0,
    });
  });

  it('отрицательные значения считаются нулями', () => {
    expect(sumEntries([{ calories: -500, protein: -10, fat: -10, carbs: -10 }])).toEqual({
      calories: 0,
      protein: 0,
      fat: 0,
      carbs: 0,
    });
  });

  it('переживает большой дневник', () => {
    const many = Array.from({ length: 10_000 }, () => ({ calories: 1, protein: 1, fat: 1, carbs: 1 }));
    expect(sumEntries(many).calories).toBe(10_000);
  });
});

describe('calcRemaining', () => {
  const plan = { calories: 2188, protein: 158, fat: 68, carbs: 236 };

  it('пустой день оставляет полную норму', () => {
    const { eaten, remaining } = calcRemaining(plan, []);
    expect(eaten.calories).toBe(0);
    expect(remaining).toEqual(plan);
  });

  it('переедание даёт отрицательный остаток (так и показываем)', () => {
    const { remaining } = calcRemaining(plan, [{ calories: 2500, protein: 200, fat: 100, carbs: 300 }]);
    expect(remaining.calories).toBe(-312);
    expect(remaining.protein).toBe(-42);
  });

  it('без плана не падает', () => {
    const { remaining } = calcRemaining(null, [{ calories: 100 }]);
    expect(remaining.calories).toBe(-100);
  });
});

describe('calcProgress', () => {
  it('считает долю', () => {
    expect(calcProgress(1094, 2188)).toBe(0.5);
    expect(calcProgress(0, 2188)).toBe(0);
  });

  it('не превышает 1 при переедании', () => {
    expect(calcProgress(5000, 2188)).toBe(1);
  });

  it('нулевая и отрицательная цель дают 0 без деления на ноль', () => {
    expect(calcProgress(100, 0)).toBe(0);
    expect(calcProgress(100, -50)).toBe(0);
  });

  it('отрицательное съеденное даёт 0', () => {
    expect(calcProgress(-100, 2000)).toBe(0);
  });

  it('мусор даёт 0', () => {
    expect(calcProgress(NaN, 2000)).toBe(0);
    expect(calcProgress(100, NaN)).toBe(0);
  });
});

describe('calcHealthScore', () => {
  const plan = { calories: 2000 };

  it('пустой день → 0', () => {
    expect(calcHealthScore([], plan)).toBe(0);
    expect(calcHealthScore(null, plan)).toBe(0);
  });

  it('усредняет качество по калориям', () => {
    const score = calcHealthScore(
      [
        { calories: 1000, quality: 10 },
        { calories: 1000, quality: 4 },
      ],
      plan,
    );
    expect(score).toBe(7);
  });

  it('калорийное вредное перевешивает лёгкое полезное', () => {
    const score = calcHealthScore(
      [
        { calories: 900, quality: 1 },
        { calories: 100, quality: 10 },
      ],
      plan,
    );
    expect(score).toBeLessThanOrEqual(2);
  });

  it('переедание больше 10% нормы снимает 2 балла', () => {
    const withinPlan = calcHealthScore([{ calories: 1000, quality: 8 }], plan);
    const overPlan = calcHealthScore([{ calories: 3000, quality: 8 }], plan);
    expect(withinPlan).toBe(8);
    expect(overPlan).toBe(6);
  });

  it('всегда остаётся в диапазоне 0..10', () => {
    expect(calcHealthScore([{ calories: 100, quality: 999 }], plan)).toBe(10);
    expect(calcHealthScore([{ calories: 9999, quality: -50 }], plan)).toBe(0);
  });

  it('продукты с нулевой калорийностью тоже влияют', () => {
    expect(calcHealthScore([{ calories: 0, quality: 10 }], plan)).toBe(10);
  });

  it('без поля quality берёт нейтральные 5', () => {
    expect(calcHealthScore([{ calories: 500 }], plan)).toBe(5);
  });
});

describe('scaleByGrams', () => {
  const per100g = { calories: 165, protein: 31, fat: 3.6, carbs: 0 };

  it('масштабирует порцию', () => {
    expect(scaleByGrams(per100g, 200)).toEqual({ calories: 330, protein: 62, fat: 7, carbs: 0 });
    expect(scaleByGrams(per100g, 100)).toEqual({ calories: 165, protein: 31, fat: 4, carbs: 0 });
  });

  it('нулевые и отрицательные граммы зажимаются в минимум', () => {
    expect(scaleByGrams(per100g, 0).calories).toBe(2); // 1 г
    expect(scaleByGrams(per100g, -500).calories).toBe(2);
  });

  it('гигантские граммы зажимаются верхней границей', () => {
    expect(scaleByGrams(per100g, 1e9)).toEqual(scaleByGrams(per100g, LIMITS.grams.max));
  });

  it('отсутствующие поля считаются нулями', () => {
    expect(scaleByGrams({}, 100)).toEqual({ calories: 0, protein: 0, fat: 0, carbs: 0 });
    expect(scaleByGrams(null, 100)).toEqual({ calories: 0, protein: 0, fat: 0, carbs: 0 });
  });
});

describe('roundTo / startOfDay / addDays', () => {
  it('roundTo округляет до знаков', () => {
    expect(roundTo(0.3913, 1)).toBe(0.4);
    expect(roundTo(2.5, 0)).toBe(3);
    expect(roundTo('abc', 2)).toBe(0);
  });

  it('startOfDay обнуляет время', () => {
    const d = startOfDay(new Date(2026, 7, 11, 23, 45));
    expect(d.getHours()).toBe(0);
    expect(d.getDate()).toBe(11);
  });

  it('startOfDay на битой дате возвращает null', () => {
    expect(startOfDay('мусор')).toBe(null);
  });

  it('addDays переносит через границу месяца', () => {
    const d = addDays(new Date(2026, 7, 30), 5);
    expect(d.getMonth()).toBe(8);
    expect(d.getDate()).toBe(4);
  });

  it('addDays с отрицательным сдвигом идёт назад', () => {
    const d = addDays(new Date(2026, 7, 3), -5);
    expect(d.getMonth()).toBe(6);
    expect(d.getDate()).toBe(29);
  });
});
