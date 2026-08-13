/**
 * Проверка качества базы продуктов.
 *
 * Данные приезжают из USDA автоматически, и подмена продукта там — не гипотеза,
 * а случившийся факт: «Овсянка (сухая)» однажды получила цифры овсяных отрубей,
 * 246 ккал вместо 380. Числа выглядели правдоподобно, ошибку заметил пользователь
 * уже в готовом приложении. Эти тесты нужны, чтобы такое ловилось здесь.
 */

import { describe, it, expect } from 'vitest';
import { FOODS, getFood } from '../lib/foods.js';
import { KCAL_PER_G } from '../lib/calc.js';

/**
 * Калорийность по Этуотеру с поправкой на клетчатку.
 *
 * Клетчатка входит в «углеводы по разности», но усваивается частично и даёт
 * около 2 ккал/г вместо 4. Без поправки все овощи выглядят как ошибка данных.
 */
function atwater(per100g) {
  const fibre = Math.min(per100g.fibre ?? 0, per100g.carbs ?? 0);
  const netCarbs = (per100g.carbs ?? 0) - fibre;
  return (
    (per100g.protein ?? 0) * KCAL_PER_G.protein +
    (per100g.fat ?? 0) * KCAL_PER_G.fat +
    netCarbs * KCAL_PER_G.carbs +
    fibre * 2
  );
}

/**
 * Продукты, к которым формула Этуотера неприменима, — и почему.
 *
 * Это не поблажка ради зелёных тестов: у каждой позиции есть физическая причина,
 * по которой сумма белков, жиров и углеводов не обязана давать заявленные калории.
 */
const ATWATER_EXEMPT = new Set([
  // Калории от этилового спирта: 7 ккал/г, а спирт — не белок, не жир и не углевод.
  'beer', 'beer_dark', 'wine_dry', 'wine_white', 'champagne', 'vodka', 'whiskey', 'cognac',
  // Клетчатки столько, что даже поправка в 2 ккал/г завышает результат:
  // грубые отруби и семена усваиваются гораздо хуже.
  'bran', 'chia', 'flax_seeds',
  // Цитрусовые: заметная доля углеводов — органические кислоты,
  // они дают меньше калорий, чем сахара.
  'lemon', 'lime',
]);

describe('целостность данных', () => {
  it('в каталоге больше четырёхсот продуктов', () => {
    expect(FOODS.length).toBeGreaterThan(400);
  });

  it('у каждого продукта есть название на обоих языках', () => {
    const broken = FOODS.filter((food) => !food.name?.ru?.trim() || !food.name?.en?.trim());
    expect(broken.map((f) => f.id)).toEqual([]);
  });

  it('идентификаторы уникальны', () => {
    const ids = FOODS.map((food) => food.id);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it('все значения на 100 г — конечные неотрицательные числа', () => {
    const broken = [];
    for (const food of FOODS) {
      for (const key of ['calories', 'protein', 'fat', 'carbs']) {
        const value = food.per100g[key];
        if (!Number.isFinite(value) || value < 0) broken.push(`${food.id}.${key}=${value}`);
      }
    }
    expect(broken).toEqual([]);
  });
});

describe('правдоподобность значений', () => {
  it('калорийность не превышает физического предела', () => {
    // Чистый жир — 900 ккал/100 г. Больше не бывает ничего.
    const broken = FOODS.filter((food) => food.per100g.calories > 900);
    expect(broken.map((f) => `${f.id}=${f.per100g.calories}`)).toEqual([]);
  });

  it('сумма макронутриентов не превышает 100 г на 100 г продукта', () => {
    const broken = FOODS.filter((food) => {
      const { protein = 0, fat = 0, carbs = 0 } = food.per100g;
      return protein + fat + carbs > 102; // допуск на округления
    });
    expect(broken.map((f) => f.id)).toEqual([]);
  });

  it('калории сходятся с составом (с поправкой на клетчатку)', () => {
    const broken = [];

    for (const food of FOODS) {
      if (ATWATER_EXEMPT.has(food.id)) continue;

      const declared = food.per100g.calories;
      const computed = atwater(food.per100g);
      if (declared < 20 && computed < 20) continue;

      const drift = Math.abs(computed - declared) / Math.max(declared, 20);
      if (drift > 0.25) {
        broken.push(`${food.name.ru}: заявлено ${declared}, по составу ${Math.round(computed)}`);
      }
    }

    expect(broken).toEqual([]);
  });
});

describe('опорные продукты', () => {
  /**
   * Значения проверены по справочникам. Если автоматическая сборка подменит
   * продукт другим, эти проверки упадут — именно так и была поймана овсянка.
   */
  const REFERENCE = [
    { id: 'oatmeal_dry', ru: 'Овсянка (сухая)', calories: [340, 400], protein: [10, 17], fat: [4, 9] },
    { id: 'chicken_breast', ru: 'Куриная грудка', calories: [150, 200], protein: [28, 34], fat: [1, 8] },
    { id: 'chicken_thigh', ru: 'Куриное бедро', calories: [170, 250], protein: [22, 30], fat: [8, 16] },
    { id: 'egg', ru: 'Яйцо', calories: [130, 165], protein: [11, 14], fat: [9, 12] },
    { id: 'rice_white_cooked', ru: 'Рис отварной', calories: [110, 145], protein: [2, 4], fat: [0, 2] },
    { id: 'buckwheat_cooked', ru: 'Гречка отварная', calories: [90, 135], protein: [3, 6], fat: [0, 3] },
    // Границы покрывают и дикого лосося (постнее, ~8 г жира), и фермерского (~13 г).
    // Оба варианта — настоящий лосось, сужать диапазон под один из них неверно.
    { id: 'salmon', ru: 'Лосось', calories: [160, 230], protein: [19, 27], fat: [6, 16] },
    { id: 'apple', ru: 'Яблоко', calories: [45, 60], protein: [0, 1], fat: [0, 1] },
    { id: 'sugar', ru: 'Сахар', calories: [380, 400], protein: [0, 1], fat: [0, 1] },
    { id: 'olive_oil', ru: 'Оливковое масло', calories: [860, 900], protein: [0, 1], fat: [95, 100] },
  ];

  for (const item of REFERENCE) {
    it(`${item.ru} — значения в разумных пределах`, () => {
      const food = getFood(item.id);
      expect(food, `продукт ${item.id} пропал из каталога`).toBeTruthy();

      const { calories, protein, fat } = food.per100g;
      expect(calories, `калории ${calories}`).toBeGreaterThanOrEqual(item.calories[0]);
      expect(calories, `калории ${calories}`).toBeLessThanOrEqual(item.calories[1]);
      expect(protein, `белки ${protein}`).toBeGreaterThanOrEqual(item.protein[0]);
      expect(protein, `белки ${protein}`).toBeLessThanOrEqual(item.protein[1]);
      expect(fat, `жиры ${fat}`).toBeGreaterThanOrEqual(item.fat[0]);
      expect(fat, `жиры ${fat}`).toBeLessThanOrEqual(item.fat[1]);
    });
  }
});

describe('оценка полезности', () => {
  it('у всех продуктов есть оценка от 0 до 10', () => {
    const broken = FOODS.filter((food) => !Number.isFinite(food.quality) || food.quality < 0 || food.quality > 10);
    expect(broken.map((f) => f.id)).toEqual([]);
  });

  it('овощи полезнее сладкого и фастфуда', () => {
    const veg = getFood('broccoli').quality;
    expect(veg).toBeGreaterThan(getFood('sugar').quality);
    expect(veg).toBeGreaterThan(getFood('cola').quality);
    expect(veg).toBeGreaterThan(getFood('chips').quality);
  });

  it('постный белок оценивается выше жирного фастфуда', () => {
    expect(getFood('chicken_breast').quality).toBeGreaterThan(getFood('nuggets').quality);
  });
});
