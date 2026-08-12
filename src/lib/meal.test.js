import { describe, it, expect } from 'vitest';
import {
  buildMeal,
  withPortions,
  withIngredients,
  withManualNutrients,
  mealName,
  mealQuality,
  formatPortions,
  PORTION_LIMITS,
} from './meal.js';

const ITEMS = [
  { name: 'Яйцо куриное', grams: 55, calories: 79, protein: 7, fat: 5, carbs: 0, quality: 9 },
  { name: 'Куриное бедро', grams: 200, calories: 436, protein: 56, fat: 21, carbs: 2, quality: 7 },
  { name: 'Гречка отварная', grams: 200, calories: 184, protein: 7, fat: 1, carbs: 40, quality: 10 },
];

describe('buildMeal', () => {
  it('складывает ингредиенты в одно блюдо', () => {
    const meal = buildMeal(ITEMS);
    expect(meal.grams).toBe(455);
    expect(meal.calories).toBe(699);
    expect(meal.protein).toBe(70);
    expect(meal.ingredients).toHaveLength(3);
    expect(meal.portions).toBe(1);
  });

  it('сохраняет базовые значения отдельно от отображаемых', () => {
    const meal = buildMeal(ITEMS);
    expect(meal.base.calories).toBe(meal.calories);
  });

  it('пустой список не роняет сборку', () => {
    const meal = buildMeal([]);
    expect(meal.calories).toBe(0);
    expect(meal.ingredients).toEqual([]);
    expect(meal.name).toBe('Приём пищи');
  });

  it('битые позиции не ломают сумму', () => {
    const meal = buildMeal([{ name: 'Хлеб', calories: 'абв', grams: -50, protein: null }]);
    expect(Number.isFinite(meal.calories)).toBe(true);
    expect(meal.grams).toBe(0);
  });
});

describe('mealName', () => {
  it('один ингредиент — его же имя', () => {
    expect(mealName([{ name: 'Борщ', calories: 100 }])).toBe('Борщ');
  });

  it('два ингредиента: калорийный первым, соединение через «и»', () => {
    expect(mealName(ITEMS.slice(0, 2))).toBe('Куриное бедро и яйцо куриное');
  });

  it('не использует предлог «с» — склонять названия нечем', () => {
    expect(mealName(ITEMS.slice(0, 2))).not.toContain(' с ');
  });

  it('три и больше — «и ещё N»', () => {
    expect(mealName(ITEMS)).toBe('Куриное бедро и ещё 2');
  });

  it('пустой список даёт запасное название', () => {
    expect(mealName([])).toBe('Приём пищи');
    expect(mealName(null)).toBe('Приём пищи');
  });
});

describe('mealQuality', () => {
  it('усредняет по калориям', () => {
    expect(mealQuality(ITEMS)).toBeGreaterThan(7);
    expect(mealQuality(ITEMS)).toBeLessThanOrEqual(10);
  });

  it('пустой состав даёт 0', () => {
    expect(mealQuality([])).toBe(0);
  });

  it('калорийный вредный ингредиент тянет оценку вниз', () => {
    const score = mealQuality([
      { calories: 900, quality: 1 },
      { calories: 100, quality: 10 },
    ]);
    expect(score).toBeLessThan(3);
  });
});

describe('withPortions', () => {
  it('масштабирует всё от базовых значений', () => {
    const meal = withPortions(buildMeal(ITEMS), 2);
    expect(meal.grams).toBe(910);
    expect(meal.calories).toBe(1398);
    expect(meal.portions).toBe(2);
  });

  it('повторное изменение не накапливает округления', () => {
    const meal = buildMeal(ITEMS);
    const grown = withPortions(withPortions(withPortions(meal, 3), 7), 1);
    expect(grown.calories).toBe(meal.calories);
    expect(grown.grams).toBe(meal.grams);
  });

  it('дробные порции работают', () => {
    expect(withPortions(buildMeal(ITEMS), 0.5).calories).toBe(350);
  });

  it('зажимает границы', () => {
    expect(withPortions(buildMeal(ITEMS), 0).portions).toBe(PORTION_LIMITS.min);
    expect(withPortions(buildMeal(ITEMS), 999).portions).toBe(PORTION_LIMITS.max);
    expect(withPortions(buildMeal(ITEMS), -5).portions).toBe(PORTION_LIMITS.min);
  });

  it('мусор не даёт NaN', () => {
    const meal = withPortions(buildMeal(ITEMS), NaN);
    expect(Number.isFinite(meal.calories)).toBe(true);
  });
});

describe('withIngredients', () => {
  it('пересобирает итог после удаления', () => {
    const meal = buildMeal(ITEMS);
    const next = withIngredients(meal, meal.ingredients.slice(1));
    expect(next.grams).toBe(400);
    expect(next.calories).toBe(620);
  });

  it('сохраняет множитель порций', () => {
    const meal = withPortions(buildMeal(ITEMS), 2);
    const next = withIngredients(meal, meal.ingredients.slice(1));
    expect(next.portions).toBe(2);
    expect(next.grams).toBe(800);
  });

  it('пустой состав обнуляет блюдо, а не ломает его', () => {
    const next = withIngredients(buildMeal(ITEMS), []);
    expect(next.calories).toBe(0);
    expect(next.quality).toBe(0);
  });
});

describe('withManualNutrients', () => {
  it('перезаписывает КБЖУ и помечает блюдо', () => {
    const meal = withManualNutrients(buildMeal(ITEMS), { calories: 500, protein: 40, fat: 20, carbs: 30 });
    expect(meal.calories).toBe(500);
    expect(meal.manualNutrients).toBe(true);
  });

  it('ручные значения тоже масштабируются порциями', () => {
    const meal = withPortions(withManualNutrients(buildMeal(ITEMS), { calories: 500 }), 2);
    expect(meal.calories).toBe(1000);
  });

  it('отрицательные значения зажимаются', () => {
    const meal = withManualNutrients(buildMeal(ITEMS), { calories: -100, protein: -5 });
    expect(meal.calories).toBe(0);
    expect(meal.protein).toBe(0);
  });
});

describe('formatPortions', () => {
  it('русские склонения', () => {
    expect(formatPortions(1)).toBe('1 порция');
    expect(formatPortions(2)).toBe('2 порции');
    expect(formatPortions(4)).toBe('4 порции');
    expect(formatPortions(5)).toBe('5 порций');
    expect(formatPortions(11)).toBe('11 порций');
    expect(formatPortions(12)).toBe('12 порций');
  });

  it('дробные порции', () => {
    expect(formatPortions(0.5)).toBe('0.5 порции');
  });

  it('английский вариант', () => {
    expect(formatPortions(1, 'en')).toBe('1 serving');
    expect(formatPortions(3, 'en')).toBe('3 servings');
  });
});
