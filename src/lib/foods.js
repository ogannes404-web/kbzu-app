/**
 * Каталог продуктов для экрана «Описать вручную».
 *
 * Данные собираются из двух слоёв:
 *   1. seed.js — курируемый список: id, названия, категория, эмодзи, базовые макросы;
 *   2. generated.js — точные нутриенты из USDA FoodData Central (перезаписывается скриптом).
 *
 * Поверх этого «Полезность» 0..10 считается по Nutri-Score 2023 — одинаковым
 * правилом для всех продуктов, включая распознанные ИИ.
 */

import { SEED_FOODS, CATEGORY, CATEGORY_LABELS } from '../data/seed.js';
import { GENERATED_FOODS, GENERATED_AT } from '../data/generated.js';
import { nutriScore } from './nutriscore.js';

export { CATEGORY, CATEGORY_LABELS };
export const FOOD_DATA_GENERATED_AT = GENERATED_AT;

const generatedById = new Map(
  Array.isArray(GENERATED_FOODS) ? GENERATED_FOODS.map((food) => [food.id, food]) : [],
);

/** Есть ли точные данные USDA — показываем в профиле, чтобы было видно источник. */
export const HAS_USDA_DATA = generatedById.size > 0;

/**
 * Nutri-Score считается по девяти нутриентам. Если каких-то нет, формула не падает,
 * а молча трактует их как нули — и продукт незаслуженно улетает в грейд A:
 * солёная икра без данных по натрию выглядит полезнее брокколи.
 *
 * Поэтому оценка помечается как достоверная только при полном наборе данных,
 * а интерфейс показывает приблизительные значения со знаком «~».
 */
const REQUIRED_FOR_SCORE = ['calories', 'protein', 'sugars', 'saturatedFat', 'fibre'];

function hasFullNutrients(per100g) {
  const saltKnown = Number.isFinite(per100g.sodiumMg) || Number.isFinite(per100g.salt);
  return saltKnown && REQUIRED_FOR_SCORE.every((key) => Number.isFinite(per100g[key]));
}

function build(seed) {
  const generated = generatedById.get(seed.id);
  const per100g = generated?.per100g ? { ...seed.per100g, ...generated.per100g } : { ...seed.per100g };

  const scored = nutriScore({ ...per100g, fvlPercent: seed.fvlPercent }, seed.nsCategory);
  const confident = hasFullNutrients(per100g);

  return {
    ...seed,
    per100g,
    quality: scored.quality,
    nutriGrade: scored.grade,
    nutriScoreValue: scored.score,
    /** true — все нутриенты на месте, «Полезность» можно показывать как точную. */
    qualityConfident: confident,
    /** true — макросы подтверждены лабораторными данными USDA. */
    precise: Boolean(generated),
    source: generated ? 'usda' : 'seed',
  };
}

export const FOODS = SEED_FOODS.map(build);

const BY_ID = new Map(FOODS.map((food) => [food.id, food]));

export function getFood(id) {
  return BY_ID.get(id) ?? null;
}

/**
 * Поиск по названию: регистронезависимый, ищет по обоим языкам.
 * Совпадение с начала названия ранжируется выше, чем совпадение в середине,
 * иначе «сыр» первым делом выдаёт «творожный сыр», а не «сыр российский».
 */
export function searchFoods(query, lang = 'ru', limit = 40) {
  const q = String(query ?? '').trim().toLowerCase();
  if (q === '') return FOODS.slice(0, limit);

  const other = lang === 'ru' ? 'en' : 'ru';
  const scored = [];

  for (const food of FOODS) {
    const primary = food.name[lang]?.toLowerCase() ?? '';
    const secondary = food.name[other]?.toLowerCase() ?? '';

    let rank = -1;
    if (primary.startsWith(q)) rank = 3;
    else if (primary.includes(` ${q}`)) rank = 2;
    else if (primary.includes(q)) rank = 1;
    else if (secondary.includes(q)) rank = 0;

    if (rank >= 0) scored.push({ food, rank });
  }

  return scored
    .sort((a, b) => b.rank - a.rank || a.food.name[lang].localeCompare(b.food.name[lang]))
    .slice(0, limit)
    .map((item) => item.food);
}

export function foodsByCategory(category) {
  return FOODS.filter((food) => food.category === category);
}

/** Категории в порядке показа, пустые отфильтрованы. */
export function categoriesWithFoods() {
  return Object.values(CATEGORY).filter((category) => FOODS.some((food) => food.category === category));
}
