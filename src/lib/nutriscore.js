/**
 * Nutri-Score (редакция 2023) — источник шкалы «Полезность 0/10».
 *
 * Почему именно он: алгоритм публичный, детерминированный и считается из тех же
 * нутриентов, что уже есть в USDA FoodData Central. Ручная разметка «полезности»
 * не масштабируется и не воспроизводима — здесь же любой продукт, включая новый
 * распознанный ИИ, получает оценку по одному и тому же правилу.
 *
 * Схема: score = (штрафные баллы) − (бонусные баллы), затем грейд A..E.
 * Все нутриенты — на 100 г (для напитков на 100 мл).
 *
 * Источники:
 *   Nutri-Score 2023 update, Nature Food (2024)
 *   FSA-NPS 2023 technical reference
 */

import { clamp, toNumber } from './calc.js';

export const GRADE = { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E' };

/** Категория влияет и на набор шкал, и на пороги грейдов. */
export const NS_CATEGORY = {
  GENERAL: 'general',
  FAT: 'fat', // жиры, масла, орехи, семена
  BEVERAGE: 'beverage',
  RED_MEAT: 'red_meat', // белковые баллы ограничены 2 (правило 2023)
  CHEESE: 'cheese', // белковые баллы считаются всегда
  WATER: 'water',
};

const KJ_PER_KCAL = 4.184;

/**
 * Возвращает число баллов по возрастающей шкале порогов:
 * значение строго больше порога добавляет балл.
 */
function pointsFromThresholds(value, thresholds) {
  const v = Math.max(0, toNumber(value, 0));
  let points = 0;
  for (const threshold of thresholds) {
    if (v > threshold) points += 1;
    else break;
  }
  return points;
}

/* ── Штрафные шкалы ─────────────────────────────────────────── */

/** Энергия, кДж. 0–10 баллов, шаг 335 кДж. */
const ENERGY_GENERAL = [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350];
/** Для напитков шкала своя и гораздо плотнее. */
const ENERGY_BEVERAGE = [30, 90, 150, 210, 240, 270, 300, 330, 360, 390];

/** Сахара, г. 0–15 баллов, шаг 3.4 г (ужесточено в 2023). */
const SUGARS_GENERAL = [3.4, 6.8, 10, 14, 17, 20, 24, 27, 31, 34, 37, 41, 44, 48, 51];
const SUGARS_BEVERAGE = [0.5, 2, 3.5, 5, 6, 7, 8, 9, 10, 11];

/** Насыщенные жиры, г. 0–10 баллов, 1 балл на грамм. */
const SATFAT_GENERAL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Для жиров и масел считается доля насыщенных в общем жире, %. */
const SATFAT_RATIO_FAT = [10, 16, 22, 28, 34, 40, 46, 52, 58, 64];

/** Соль, г. 0–20 баллов, шаг 0.2 г (ужесточено в 2023). */
const SALT = [0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 3.8, 4];

/* ── Бонусные шкалы ─────────────────────────────────────────── */

/** Белок, г. 0–7 баллов. */
const PROTEIN_GENERAL = [2.4, 4.8, 7.2, 9.6, 12, 14, 17];
const PROTEIN_BEVERAGE = [1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3];

/** Клетчатка (AOAC), г. 0–5 баллов. */
const FIBRE = [3, 4.1, 5.2, 6.3, 7.4];

/** Доля фруктов/овощей/бобовых/орехов, %. 0–5 баллов. */
function fvlPoints(percent, isBeverage) {
  const p = clamp(percent, 0, 100);
  if (isBeverage) {
    if (p > 80) return 10;
    if (p > 60) return 4;
    if (p > 40) return 2;
    return 0;
  }
  if (p > 80) return 5;
  if (p > 60) return 2;
  if (p > 40) return 1;
  return 0;
}

/* ── Основной расчёт ────────────────────────────────────────── */

/**
 * @param {object} nutrients на 100 г / 100 мл
 *   { calories, protein, fat, saturatedFat, carbs, sugars, fibre, salt, sodiumMg, fvlPercent }
 *   Соль можно задать либо `salt` (г), либо `sodiumMg` (мг): соль = натрий × 2.5.
 * @param {string} category NS_CATEGORY
 * @param {boolean} hasSweetener только для напитков: +4 штрафных балла (правило 2023)
 */
export function nutriScore(nutrients = {}, category = NS_CATEGORY.GENERAL, hasSweetener = false) {
  const isBeverage = category === NS_CATEGORY.BEVERAGE || category === NS_CATEGORY.WATER;

  // Вода всегда A — это отдельное правило, а не результат подсчёта.
  if (category === NS_CATEGORY.WATER) {
    return { score: -15, grade: GRADE.A, negative: 0, positive: 0, quality: 10 };
  }

  const energyKj = resolveEnergyKj(nutrients);
  const salt = resolveSaltGrams(nutrients);
  const fat = Math.max(0, toNumber(nutrients.fat, 0));
  const satFat = Math.max(0, toNumber(nutrients.saturatedFat, 0));

  const energyPoints = pointsFromThresholds(energyKj, isBeverage ? ENERGY_BEVERAGE : ENERGY_GENERAL);
  const sugarPoints = pointsFromThresholds(nutrients.sugars, isBeverage ? SUGARS_BEVERAGE : SUGARS_GENERAL);

  const satFatPoints =
    category === NS_CATEGORY.FAT
      ? pointsFromThresholds(fat > 0 ? (satFat / fat) * 100 : 0, SATFAT_RATIO_FAT)
      : pointsFromThresholds(satFat, SATFAT_GENERAL);

  const saltPoints = pointsFromThresholds(salt, SALT);
  const sweetenerPoints = isBeverage && hasSweetener ? 4 : 0;

  const negative = energyPoints + sugarPoints + satFatPoints + saltPoints + sweetenerPoints;

  const fvl = fvlPoints(nutrients.fvlPercent, isBeverage);
  const fibrePoints = pointsFromThresholds(nutrients.fibre, FIBRE);
  let proteinPoints = pointsFromThresholds(nutrients.protein, isBeverage ? PROTEIN_BEVERAGE : PROTEIN_GENERAL);

  // Правило 2023: у красного мяса белковые баллы ограничены двумя.
  if (category === NS_CATEGORY.RED_MEAT) proteinPoints = Math.min(2, proteinPoints);

  // Классическое правило: при большом штрафе белок не засчитывается —
  // иначе солёный жирный сыр «выезжал» бы на белке. Сыр и продукты
  // с высокой долей фруктов/овощей из этого правила исключены.
  const proteinCounts = negative < 11 || category === NS_CATEGORY.CHEESE || fvl === 5;
  const positive = fvl + fibrePoints + (proteinCounts ? proteinPoints : 0);

  const score = negative - positive;

  return {
    score,
    negative,
    positive,
    grade: gradeFromScore(score, isBeverage),
    quality: qualityFromScore(score, isBeverage),
  };
}

function resolveEnergyKj(nutrients) {
  const kj = toNumber(nutrients.energyKj, NaN);
  if (Number.isFinite(kj) && kj > 0) return kj;
  return Math.max(0, toNumber(nutrients.calories, 0)) * KJ_PER_KCAL;
}

function resolveSaltGrams(nutrients) {
  const salt = toNumber(nutrients.salt, NaN);
  if (Number.isFinite(salt) && salt >= 0) return salt;
  const sodiumMg = Math.max(0, toNumber(nutrients.sodiumMg, 0));
  return (sodiumMg * 2.5) / 1000;
}

export function gradeFromScore(score, isBeverage = false) {
  const s = toNumber(score, 0);
  if (isBeverage) {
    if (s <= 2) return GRADE.B; // A у напитков — только вода
    if (s <= 6) return GRADE.C;
    if (s <= 9) return GRADE.D;
    return GRADE.E;
  }
  if (s < 1) return GRADE.A;
  if (s < 3) return GRADE.B;
  if (s < 11) return GRADE.C;
  if (s < 19) return GRADE.D;
  return GRADE.E;
}

/**
 * Nutri-Score → «Полезность» 0..10.
 *
 * Разворачиваем рабочий диапазон шкалы линейно: нижняя точка (−5 для еды,
 * −4 для напитков) → 10 баллов, порог грейда E (19 и 10 соответственно) → 0.
 * Границы выбраны так, чтобы шкала совпадала с грейдами по краям:
 * куриная грудка и брокколи дают 10, сахар и кола — 0.
 */
export function qualityFromScore(score, isBeverage = false) {
  const min = isBeverage ? -4 : -5;
  const max = isBeverage ? 10 : 19;
  const s = clamp(score, min, max);
  const ratio = (s - min) / (max - min);
  return Math.round(clamp(10 * (1 - ratio), 0, 10));
}

/** Цвет грейда для бейджа — официальная палитра Nutri-Score. */
export const GRADE_COLOR = {
  [GRADE.A]: '#038141',
  [GRADE.B]: '#85BB2F',
  [GRADE.C]: '#FECB02',
  [GRADE.D]: '#EE8100',
  [GRADE.E]: '#E63E11',
};

/**
 * Удобная обёртка: продукт из базы → полезность 0..10.
 * Если у продукта уже посчитано поле `quality` (пришло из сборки датасета) —
 * берём его и не считаем заново на каждый рендер.
 */
export function foodQuality(food) {
  if (!food) return 5;
  if (Number.isFinite(food.quality)) return clamp(food.quality, 0, 10);
  return nutriScore(food.per100g, food.nsCategory ?? NS_CATEGORY.GENERAL).quality;
}
