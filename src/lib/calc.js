/**
 * Чистые функции расчёта КБЖУ. Ни одна из них не трогает DOM, storage или Telegram —
 * всё детерминировано и покрыто тестами (calc.test.js).
 *
 * Формулы восстановлены по эталонным цифрам оригинального приложения:
 * мужчина, 25 лет, 180 см, 90 кг, лёгкая активность, цель 81 кг к дате через 161 день
 *   BMR  = 10·90 + 6.25·180 − 5·25 + 5      = 1905
 *   TDEE = 1905 · 1.375                      = 2619
 *   дефицит = (90−81)·7716 / 161             = 431 ккал/день
 *   норма = 2619 − 431                       = 2188  ← совпадает с экраном
 *   белки = 1.75 г/кг · 90                   = 158 г ← совпадает
 *   жиры  = 0.75 г/кг · 90                   = 68 г  ← совпадает
 *   углеводы = (2188 − 158·4 − 68·9) / 4     = 236 г ← совпадает
 */

export const SEX = { MALE: 'male', FEMALE: 'female', OTHER: 'other' };

/**
 * Главная цель.
 *
 * Удержание веса — не то же самое, что «сбросить ноль килограммов»: там нет ни
 * целевой даты, ни темпа, а норма калорий равна суточному расходу без дефицита.
 */
export const GOAL_TYPE = { LOSE: 'lose', GAIN: 'gain', MAINTAIN: 'maintain' };

export const ACTIVITY = {
  MINIMAL: 'minimal',
  LIGHT: 'light',
  MEDIUM: 'medium',
  HIGH: 'high',
  VERY_HIGH: 'very_high',
};

/** Множители TDEE (классическая шкала Харриса—Бенедикта). */
export const ACTIVITY_FACTOR = {
  [ACTIVITY.MINIMAL]: 1.2,
  [ACTIVITY.LIGHT]: 1.375,
  [ACTIVITY.MEDIUM]: 1.55,
  [ACTIVITY.HIGH]: 1.725,
  [ACTIVITY.VERY_HIGH]: 1.9,
};

/** 3500 ккал на фунт жировой ткани × 2.20462 фунта в кг. */
export const KCAL_PER_KG = 7716;

export const PROTEIN_G_PER_KG = 1.75;
export const FAT_G_PER_KG = 0.75;

export const KCAL_PER_G = { protein: 4, fat: 9, carbs: 4 };

/** Физиологические границы. Вне их значения зажимаются, чтобы UI не показал NaN. */
export const LIMITS = {
  weightKg: { min: 30, max: 300 },
  heightCm: { min: 100, max: 250 },
  ageYears: { min: 14, max: 100 },
  calories: { min: 800, max: 6000 },
  grams: { min: 1, max: 5000 },
  paceKgPerWeek: { min: 0.1, max: 0.7 },
  /** Больше килограмма в неделю дефицитом не выжимаем ни при какой цели. */
  dailyDeficit: 1100,
};

/** Нижняя граница суточной нормы — ниже неё план не опускается даже при агрессивной цели. */
export const MIN_SAFE_CALORIES = {
  [SEX.MALE]: 1500,
  [SEX.FEMALE]: 1200,
  [SEX.OTHER]: 1350,
};

export const PACE_DEFAULT = 0.4;

const MS_PER_DAY = 86_400_000;

/* ─────────────────────────── утилиты ─────────────────────────── */

/** Приводит что угодно к конечному числу; мусор → fallback. */
export function toNumber(value, fallback = 0) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.').trim());
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function clamp(value, min, max) {
  const n = toNumber(value, min);
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

function clampTo(value, range) {
  return clamp(value, range.min, range.max);
}

/* ─────────────────────────── метаболизм ─────────────────────────── */

/**
 * Базовый метаболизм, Mifflin—St Jeor.
 * «Другое» берём как среднее между мужской (+5) и женской (−161) поправкой = −78.
 */
export function calcBMR({ sex, weightKg, heightCm, ageYears }) {
  const w = clampTo(weightKg, LIMITS.weightKg);
  const h = clampTo(heightCm, LIMITS.heightCm);
  const a = clampTo(ageYears, LIMITS.ageYears);

  const sexOffset = sex === SEX.MALE ? 5 : sex === SEX.FEMALE ? -161 : -78;

  return Math.round(10 * w + 6.25 * h - 5 * a + sexOffset);
}

/** Суточный расход с учётом активности. Неизвестный уровень → минимальный множитель. */
export function calcTDEE({ bmr, activity }) {
  const factor = ACTIVITY_FACTOR[activity] ?? ACTIVITY_FACTOR[ACTIVITY.MINIMAL];
  return Math.round(Math.max(0, toNumber(bmr, 0)) * factor);
}

/* ─────────────────────────── даты и темп ─────────────────────────── */

/** Целое число дней между датами. Всегда ≥ 1: «сегодня» — это один день пути. */
export function daysBetween(from, to) {
  const a = startOfDay(from);
  const b = startOfDay(to);
  if (!a || !b) return 1;
  const diff = Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
  return Math.max(1, diff);
}

export function startOfDay(date) {
  // new Date(null) и new Date('') дают не Invalid Date, а эпоху (01.01.1970),
  // из-за чего пустое поле превращалось бы в валидную дату и 56 лет возраста.
  if (date === null || date === undefined || date === '') return null;
  const d = date instanceof Date ? new Date(date.getTime()) : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, days) {
  const d = startOfDay(date) ?? startOfDay(new Date());
  d.setDate(d.getDate() + Math.round(toNumber(days, 0)));
  return d;
}

/**
 * Темп (кг/неделю) → дата достижения цели.
 * Если цель равна текущему весу или темп нулевой — возвращаем «завтра»:
 * бесконечную дату показывать пользователю нельзя.
 */
export function paceToDate({ currentWeightKg, targetWeightKg, paceKgPerWeek, from = new Date() }) {
  const delta = Math.abs(clampTo(currentWeightKg, LIMITS.weightKg) - clampTo(targetWeightKg, LIMITS.weightKg));
  const pace = clampTo(paceKgPerWeek, LIMITS.paceKgPerWeek);
  if (delta === 0) return addDays(from, 1);
  const days = Math.ceil((delta / pace) * 7);
  return addDays(from, Math.max(1, days));
}

/**
 * Дата достижения цели → темп (кг/неделю), зажатый в границы слайдера.
 * Обратная функция к paceToDate.
 */
export function dateToPace({ currentWeightKg, targetWeightKg, targetDate, from = new Date() }) {
  const delta = Math.abs(clampTo(currentWeightKg, LIMITS.weightKg) - clampTo(targetWeightKg, LIMITS.weightKg));
  const days = daysBetween(from, targetDate);
  if (delta === 0) return LIMITS.paceKgPerWeek.min;
  const pace = (delta / days) * 7;
  return clampTo(roundTo(pace, 1), LIMITS.paceKgPerWeek);
}

export function roundTo(value, decimals = 0) {
  const factor = 10 ** decimals;
  return Math.round(toNumber(value, 0) * factor) / factor;
}

/* ─────────────────────────── план ─────────────────────────── */

/**
 * Суточный дефицит (>0 — худеем) или профицит (<0 — набираем).
 * Абсолютное значение зажато LIMITS.dailyDeficit.
 */
export function calcDailyDeficit({ currentWeightKg, targetWeightKg, days }) {
  const current = clampTo(currentWeightKg, LIMITS.weightKg);
  const target = clampTo(targetWeightKg, LIMITS.weightKg);
  const d = Math.max(1, Math.round(toNumber(days, 1)));
  const raw = ((current - target) * KCAL_PER_KG) / d;
  return Math.round(clamp(raw, -LIMITS.dailyDeficit, LIMITS.dailyDeficit));
}

/** Норма калорий = TDEE − дефицит, с защитой от опасно низких значений. */
export function calcTargetCalories({ tdee, dailyDeficit, sex }) {
  const floor = MIN_SAFE_CALORIES[sex] ?? MIN_SAFE_CALORIES[SEX.OTHER];
  const raw = toNumber(tdee, 0) - toNumber(dailyDeficit, 0);
  return Math.round(clamp(raw, floor, LIMITS.calories.max));
}

/**
 * БЖУ: белок и жир привязаны к массе тела, углеводы добирают остаток калорий.
 * Если белок с жиром уже перекрывают всю норму (очень низкая калорийность при
 * большом весе) — пропорционально ужимаем их, углеводы уходят в 0.
 */
export function calcMacros({ calories, weightKg }) {
  const kcal = clamp(calories, 0, LIMITS.calories.max);
  const w = clampTo(weightKg, LIMITS.weightKg);

  let protein = Math.round(PROTEIN_G_PER_KG * w);
  let fat = Math.round(FAT_G_PER_KG * w);

  const baseKcal = protein * KCAL_PER_G.protein + fat * KCAL_PER_G.fat;

  if (baseKcal > kcal) {
    const scale = kcal / baseKcal;
    protein = Math.floor(protein * scale);
    fat = Math.floor(fat * scale);
    return { protein, fat, carbs: 0 };
  }

  const carbs = Math.round((kcal - baseKcal) / KCAL_PER_G.carbs);
  return { protein, fat, carbs: Math.max(0, carbs) };
}

/**
 * Полный план из анкеты. Единственная точка, где собирается всё вместе —
 * и онбординг, и кнопка «Пересчитать план» в профиле зовут именно её.
 *
 * @param {object} profile  { sex, birthDate, heightCm, weightKg, targetWeightKg, activity, targetDate }
 * @param {Date}   today    точка отсчёта (инъекция для тестов)
 */
export function calcPlan(profile, today = new Date()) {
  const ageYears = calcAge(profile.birthDate, today);
  const bmr = calcBMR({
    sex: profile.sex,
    weightKg: profile.weightKg,
    heightCm: profile.heightCm,
    ageYears,
  });
  const tdee = calcTDEE({ bmr, activity: profile.activity });

  // Удержание веса: ни дефицита, ни срока — норма равна суточному расходу.
  if (profile.goalType === GOAL_TYPE.MAINTAIN) {
    const calories = calcTargetCalories({ tdee, dailyDeficit: 0, sex: profile.sex });
    return {
      goalType: GOAL_TYPE.MAINTAIN,
      ageYears,
      bmr,
      tdee,
      days: null,
      targetDate: null,
      dailyDeficit: 0,
      calories,
      ...calcMacros({ calories, weightKg: profile.weightKg }),
      paceKgPerWeek: 0,
      weightDeltaKg: 0,
    };
  }

  const targetDate = profile.targetDate
    ? startOfDay(profile.targetDate)
    : paceToDate({
        currentWeightKg: profile.weightKg,
        targetWeightKg: profile.targetWeightKg,
        paceKgPerWeek: PACE_DEFAULT,
        from: today,
      });

  const days = daysBetween(today, targetDate);
  const dailyDeficit = calcDailyDeficit({
    currentWeightKg: profile.weightKg,
    targetWeightKg: profile.targetWeightKg,
    days,
  });
  const calories = calcTargetCalories({ tdee, dailyDeficit, sex: profile.sex });
  const macros = calcMacros({ calories, weightKg: profile.weightKg });

  return {
    goalType:
      profile.goalType ??
      (clampTo(profile.targetWeightKg, LIMITS.weightKg) > clampTo(profile.weightKg, LIMITS.weightKg)
        ? GOAL_TYPE.GAIN
        : GOAL_TYPE.LOSE),
    ageYears,
    bmr,
    tdee,
    days,
    targetDate,
    dailyDeficit,
    calories,
    ...macros,
    paceKgPerWeek: dateToPace({
      currentWeightKg: profile.weightKg,
      targetWeightKg: profile.targetWeightKg,
      targetDate,
      from: today,
    }),
    weightDeltaKg: roundTo(
      clampTo(profile.weightKg, LIMITS.weightKg) - clampTo(profile.targetWeightKg, LIMITS.weightKg),
      1,
    ),
  };
}

/** Полных лет на дату `today`. Даты из будущего дают 0. */
export function calcAge(birthDate, today = new Date()) {
  const b = startOfDay(birthDate);
  const t = startOfDay(today);
  if (!b || !t) return 0;
  let age = t.getFullYear() - b.getFullYear();
  const monthDiff = t.getMonth() - b.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && t.getDate() < b.getDate())) age -= 1;
  return Math.max(0, age);
}

/* ─────────────────────────── дневник ─────────────────────────── */

const EMPTY_TOTALS = { calories: 0, protein: 0, fat: 0, carbs: 0 };

/** Сумма КБЖУ по списку записей. Битые записи игнорируются, а не роняют экран. */
export function sumEntries(entries) {
  if (!Array.isArray(entries)) return { ...EMPTY_TOTALS };
  return entries.reduce(
    (acc, entry) => {
      if (!entry || typeof entry !== 'object') return acc;
      return {
        calories: acc.calories + Math.max(0, toNumber(entry.calories, 0)),
        protein: acc.protein + Math.max(0, toNumber(entry.protein, 0)),
        fat: acc.fat + Math.max(0, toNumber(entry.fat, 0)),
        carbs: acc.carbs + Math.max(0, toNumber(entry.carbs, 0)),
      };
    },
    { ...EMPTY_TOTALS },
  );
}

/**
 * Остаток на день. Отрицательные значения не режем — «−120 ккал» это
 * валидное состояние «переел», и главный экран его показывает.
 */
export function calcRemaining(plan, entries) {
  const eaten = sumEntries(entries);
  return {
    eaten: {
      calories: Math.round(eaten.calories),
      protein: Math.round(eaten.protein),
      fat: Math.round(eaten.fat),
      carbs: Math.round(eaten.carbs),
    },
    remaining: {
      calories: Math.round(toNumber(plan?.calories, 0) - eaten.calories),
      protein: Math.round(toNumber(plan?.protein, 0) - eaten.protein),
      fat: Math.round(toNumber(plan?.fat, 0) - eaten.fat),
      carbs: Math.round(toNumber(plan?.carbs, 0) - eaten.carbs),
    },
  };
}

/** Доля выполнения 0..1 для колец прогресса. Цель ≤ 0 → 0, чтобы не делить на ноль. */
export function calcProgress(consumed, goal) {
  const g = toNumber(goal, 0);
  if (g <= 0) return 0;
  return clamp(toNumber(consumed, 0) / g, 0, 1);
}

/**
 * «Полезность 0/10».
 *
 * ВНИМАНИЕ: точная формула оригинала на скриншотах не видна (везде 0/10 при пустом дне).
 * Здесь — собственная эвристика, задокументированная явно:
 * средневзвешенное по калориям качество продуктов (поле `quality` 0..10 в базе,
 * у распознанных ИИ блюд приходит из ответа), с поправкой −2 балла за перебор
 * дневной нормы калорий больше чем на 10%.
 */
export function calcHealthScore(entries, plan) {
  if (!Array.isArray(entries) || entries.length === 0) return 0;

  let weighted = 0;
  let totalKcal = 0;

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const kcal = Math.max(0, toNumber(entry.calories, 0));
    const quality = clamp(toNumber(entry.quality, 5), 0, 10);
    // Продукт с нулевой калорийностью (вода, чай) всё равно должен влиять —
    // даём ему минимальный вес 1, иначе он просто исчезнет из среднего.
    const weight = kcal > 0 ? kcal : 1;
    weighted += quality * weight;
    totalKcal += weight;
  }

  if (totalKcal === 0) return 0;

  let score = weighted / totalKcal;

  const goal = toNumber(plan?.calories, 0);
  if (goal > 0) {
    const eaten = sumEntries(entries).calories;
    if (eaten > goal * 1.1) score -= 2;
  }

  // Дробное значение — как в оригинале: «8.6/10», «7.98/10».
  // Целое округление скрывало бы разницу между «почти идеально» и «так себе».
  return roundTo(clamp(score, 0, 10), 2);
}

/**
 * Подпись полезности. Хвостовые нули не показываем: 7 вместо 7.00,
 * 8.6 вместо 8.60 — ровно так это выглядит в оригинале.
 */
export function formatHealthScore(score) {
  const value = roundTo(clamp(score, 0, 10), 2);
  return String(Number(value.toFixed(2)));
}

/**
 * Эмодзи-индикатор рядом со шкалой полезности.
 * Порог подобран по оригиналу: при 8.6 и 7.98 показывается 👌.
 */
export function healthScoreEmoji(score) {
  const value = clamp(score, 0, 10);
  if (value >= 9) return '🔥';
  if (value >= 7) return '👌';
  if (value >= 4) return '🙂';
  if (value > 0) return '😕';
  return '🤍';
}

/**
 * КБЖУ порции: значения в базе даны на 100 г.
 * Округляем до целых — дробные граммы белка в интерфейсе не нужны.
 */
export function scaleByGrams(per100g, grams) {
  const g = clampTo(grams, LIMITS.grams);
  const k = g / 100;
  return {
    calories: Math.round(Math.max(0, toNumber(per100g?.calories, 0)) * k),
    protein: Math.round(Math.max(0, toNumber(per100g?.protein, 0)) * k),
    fat: Math.round(Math.max(0, toNumber(per100g?.fat, 0)) * k),
    carbs: Math.round(Math.max(0, toNumber(per100g?.carbs, 0)) * k),
  };
}
