/**
 * Блюдо дневника.
 *
 * Один ввод — одно блюдо, а не отдельная запись на каждый продукт: человек ест
 * «куриные бёдра с яйцом», а не «бёдра» и «яйцо» по отдельности. Разобранные
 * позиции становятся его ингредиентами, и КБЖУ блюда — это их сумма.
 *
 * Всё считается от базовых значений одной порции. Множитель порций никогда не
 * применяется к уже умноженным числам, иначе после пары нажатий «+» цифры
 * разъезжаются из-за накопленных округлений.
 */

import { clamp, toNumber, roundTo, LIMITS } from './calc.js';

export const PORTION_LIMITS = { min: 0.25, max: 20 };

function sumIngredients(ingredients) {
  return (ingredients ?? []).reduce(
    (acc, item) => ({
      grams: acc.grams + Math.max(0, toNumber(item?.grams, 0)),
      calories: acc.calories + Math.max(0, toNumber(item?.calories, 0)),
      protein: acc.protein + Math.max(0, toNumber(item?.protein, 0)),
      fat: acc.fat + Math.max(0, toNumber(item?.fat, 0)),
      carbs: acc.carbs + Math.max(0, toNumber(item?.carbs, 0)),
    }),
    { grams: 0, calories: 0, protein: 0, fat: 0, carbs: 0 },
  );
}

/**
 * Название блюда по его ингредиентам.
 *
 * Порядок — по калорийности: главным становится самый весомый продукт.
 *
 * Соединяем через «и», а не через «с»: предлог «с» требует творительного падежа
 * («бёдра с яйцом»), а склонять названия нам нечем — вышло бы «бедро с яйцо
 * куриное». Союз «и» работает с именительным и всегда читается правильно.
 * Красивое название вроде «Куриные бёдра с яйцом» даёт разбор через ИИ.
 */
export function mealName(ingredients) {
  const list = (ingredients ?? []).filter((item) => item?.name);
  if (list.length === 0) return 'Приём пищи';
  if (list.length === 1) return list[0].name;

  const sorted = [...list].sort((a, b) => toNumber(b.calories, 0) - toNumber(a.calories, 0));
  const [main, second] = sorted;

  if (list.length === 2) return `${main.name} и ${second.name.toLowerCase()}`;
  return `${main.name} и ещё ${list.length - 1}`;
}

/** Взвешенная полезность блюда: вредный кусок весит столько, сколько в нём калорий. */
export function mealQuality(ingredients) {
  const list = ingredients ?? [];
  let weighted = 0;
  let total = 0;

  for (const item of list) {
    const kcal = Math.max(0, toNumber(item?.calories, 0));
    const weight = kcal > 0 ? kcal : 1;
    weighted += clamp(toNumber(item?.quality, 5), 0, 10) * weight;
    total += weight;
  }

  return total === 0 ? 0 : roundTo(weighted / total, 2);
}

/** Собирает блюдо из разобранных позиций. */
export function buildMeal(items, { name, photo, source = 'text', createdAt = new Date() } = {}) {
  const ingredients = (items ?? []).map((item, index) => ({
    id: item.id ?? `ing-${index}-${Math.random().toString(36).slice(2, 8)}`,
    foodId: item.foodId ?? null,
    name: item.name ?? '',
    /** Продукт каталога, по которому взяты цифры. Показывается, если отличается от названия. */
    catalogName: item.catalogName ?? null,
    grams: Math.round(Math.max(0, toNumber(item.grams, 0))),
    calories: Math.round(Math.max(0, toNumber(item.calories, 0))),
    protein: Math.round(Math.max(0, toNumber(item.protein, 0))),
    fat: Math.round(Math.max(0, toNumber(item.fat, 0))),
    carbs: Math.round(Math.max(0, toNumber(item.carbs, 0))),
    quality: clamp(toNumber(item.quality, 5), 0, 10),
  }));

  const base = sumIngredients(ingredients);

  return {
    id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name ?? mealName(ingredients),
    emoji: items?.[0]?.emoji ?? '🍽️',
    photo: photo ?? null,
    source,
    createdAt: (createdAt instanceof Date ? createdAt : new Date(createdAt)).toISOString(),
    /** Значения одной порции — единственный источник правды при пересчётах. */
    base,
    portions: 1,
    ingredients,
    quality: mealQuality(ingredients),
    ...roundAll(base),
  };
}

function roundAll(values) {
  return {
    grams: Math.round(values.grams),
    calories: Math.round(values.calories),
    protein: Math.round(values.protein),
    fat: Math.round(values.fat),
    carbs: Math.round(values.carbs),
  };
}

/** Пересчёт блюда под новое число порций. */
export function withPortions(meal, portions) {
  const factor = clamp(portions, PORTION_LIMITS.min, PORTION_LIMITS.max);
  const base = meal.base ?? sumIngredients(meal.ingredients);

  return {
    ...meal,
    portions: factor,
    grams: Math.round(base.grams * factor),
    calories: Math.round(base.calories * factor),
    protein: Math.round(base.protein * factor),
    fat: Math.round(base.fat * factor),
    carbs: Math.round(base.carbs * factor),
  };
}

/** Пересчёт после правки состава: базовые значения пересобираются из ингредиентов. */
export function withIngredients(meal, ingredients) {
  const base = sumIngredients(ingredients);
  const factor = clamp(meal.portions ?? 1, PORTION_LIMITS.min, PORTION_LIMITS.max);

  return {
    ...meal,
    ingredients,
    base,
    quality: mealQuality(ingredients),
    grams: Math.round(base.grams * factor),
    calories: Math.round(base.calories * factor),
    protein: Math.round(base.protein * factor),
    fat: Math.round(base.fat * factor),
    carbs: Math.round(base.carbs * factor),
  };
}

/**
 * Ручная правка КБЖУ всего блюда.
 *
 * Ингредиенты при этом остаются как были — они перестают сходиться с итогом,
 * и экран это честно показывает: цифры задал человек, а не расчёт.
 */
export function withManualNutrients(meal, values) {
  const base = {
    grams: clamp(values.grams ?? meal.base.grams, LIMITS.grams.min, LIMITS.grams.max),
    calories: clamp(values.calories ?? meal.base.calories, 0, LIMITS.calories.max),
    protein: clamp(values.protein ?? meal.base.protein, 0, 1000),
    fat: clamp(values.fat ?? meal.base.fat, 0, 1000),
    carbs: clamp(values.carbs ?? meal.base.carbs, 0, 1000),
  };

  return { ...withPortions({ ...meal, base }, meal.portions ?? 1), manualNutrients: true };
}

/** Подпись количества порций: «1 порция», «2 порции», «5 порций», «½ порции». */
export function formatPortions(portions, lang = 'ru') {
  const value = clamp(portions, PORTION_LIMITS.min, PORTION_LIMITS.max);

  if (lang !== 'ru') return `${trimNumber(value)} ${value === 1 ? 'serving' : 'servings'}`;

  if (!Number.isInteger(value)) return `${trimNumber(value)} порции`;

  const lastTwo = value % 100;
  const last = value % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return `${value} порций`;
  if (last === 1) return `${value} порция`;
  if (last >= 2 && last <= 4) return `${value} порции`;
  return `${value} порций`;
}

function trimNumber(value) {
  return String(Number(roundTo(value, 2).toFixed(2)));
}
