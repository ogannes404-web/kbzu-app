import { describe, it, expect } from 'vitest';
import { nutriScore, gradeFromScore, qualityFromScore, foodQuality, GRADE, NS_CATEGORY } from './nutriscore.js';

/** Значения нутриентов на 100 г / 100 мл — по USDA FoodData Central. */
const BROCCOLI = { calories: 34, protein: 2.8, fat: 0.4, saturatedFat: 0.04, sugars: 1.7, fibre: 2.6, sodiumMg: 33, fvlPercent: 100 };
const CHICKEN = { calories: 165, protein: 31, fat: 3.6, saturatedFat: 1, sugars: 0, fibre: 0, sodiumMg: 74, fvlPercent: 0 };
const SUGAR = { calories: 387, protein: 0, fat: 0, saturatedFat: 0, sugars: 100, fibre: 0, sodiumMg: 0, fvlPercent: 0 };
const COLA = { calories: 42, protein: 0, fat: 0, saturatedFat: 0, sugars: 10.6, fibre: 0, sodiumMg: 4, fvlPercent: 0 };
const MILK = { calories: 60, protein: 3.2, fat: 3.2, saturatedFat: 1.9, sugars: 4.7, fibre: 0, sodiumMg: 40, fvlPercent: 0 };
const CHIPS = { calories: 536, protein: 7, fat: 35, saturatedFat: 3.5, sugars: 0.6, fibre: 4.4, salt: 1.5, fvlPercent: 60 };
const OLIVE_OIL = { calories: 884, protein: 0, fat: 100, saturatedFat: 14, sugars: 0, fibre: 0, sodiumMg: 2, fvlPercent: 0 };

describe('nutriScore: опорные продукты', () => {
  it('вода — всегда A и максимальная полезность', () => {
    const result = nutriScore({ calories: 0 }, NS_CATEGORY.WATER);
    expect(result.grade).toBe(GRADE.A);
    expect(result.quality).toBe(10);
  });

  it('брокколи — грейд A', () => {
    const result = nutriScore(BROCCOLI);
    expect(result.grade).toBe(GRADE.A);
    expect(result.quality).toBe(10);
    expect(result.score).toBeLessThan(0);
  });

  it('куриная грудка — грейд A за счёт белка', () => {
    const result = nutriScore(CHICKEN);
    expect(result.grade).toBe(GRADE.A);
    expect(result.quality).toBe(10);
  });

  it('сахар — грейд E и нулевая полезность', () => {
    const result = nutriScore(SUGAR);
    expect(result.grade).toBe(GRADE.E);
    expect(result.quality).toBe(0);
  });

  it('кола — грейд E среди напитков', () => {
    const result = nutriScore(COLA, NS_CATEGORY.BEVERAGE);
    expect(result.grade).toBe(GRADE.E);
    expect(result.quality).toBe(0);
  });

  it('молоко — середина шкалы напитков', () => {
    const result = nutriScore(MILK, NS_CATEGORY.BEVERAGE);
    expect([GRADE.B, GRADE.C]).toContain(result.grade);
    expect(result.quality).toBeGreaterThan(3);
    expect(result.quality).toBeLessThan(9);
  });

  it('чипсы уходят в нижнюю половину шкалы', () => {
    const result = nutriScore(CHIPS);
    expect(result.quality).toBeLessThanOrEqual(5);
  });

  it('оливковое масло судится по доле насыщенных жиров, а не по их массе', () => {
    const asFat = nutriScore(OLIVE_OIL, NS_CATEGORY.FAT);
    const asGeneral = nutriScore(OLIVE_OIL, NS_CATEGORY.GENERAL);
    // 14 г насыщенных из 100 г жира — это 14%, всего 1 штрафной балл,
    // тогда как по общей шкале те же 14 г дали бы максимум 10.
    expect(asFat.score).toBeLessThan(asGeneral.score);
  });
});

describe('nutriScore: правила редакции 2023', () => {
  it('красное мясо не получает больше 2 белковых баллов', () => {
    const beef = { calories: 250, protein: 26, fat: 15, saturatedFat: 6, sugars: 0, fibre: 0, sodiumMg: 60 };
    const asRedMeat = nutriScore(beef, NS_CATEGORY.RED_MEAT);
    const asGeneral = nutriScore(beef, NS_CATEGORY.GENERAL);
    expect(asRedMeat.score).toBeGreaterThan(asGeneral.score);
    expect(asRedMeat.positive).toBe(2);
  });

  it('подсластитель в напитке добавляет 4 штрафных балла', () => {
    const diet = { calories: 1, protein: 0, fat: 0, saturatedFat: 0, sugars: 0, fibre: 0, sodiumMg: 10 };
    const withSweetener = nutriScore(diet, NS_CATEGORY.BEVERAGE, true);
    const without = nutriScore(diet, NS_CATEGORY.BEVERAGE, false);
    expect(withSweetener.score - without.score).toBe(4);
  });

  it('при большом штрафе белок не засчитывается', () => {
    // Солёная жирная колбаса: штрафов много, белок не должен её вытягивать.
    const salami = { calories: 450, protein: 20, fat: 40, saturatedFat: 15, sugars: 2, fibre: 0, salt: 3.5 };
    const result = nutriScore(salami);
    expect(result.negative).toBeGreaterThanOrEqual(11);
    expect(result.positive).toBe(0);
    expect(result.grade).toBe(GRADE.E);
  });

  it('у сыра белок засчитывается даже при большом штрафе', () => {
    const cheese = { calories: 364, protein: 23, fat: 30, saturatedFat: 19, sugars: 0.3, fibre: 0, salt: 1.8 };
    const asCheese = nutriScore(cheese, NS_CATEGORY.CHEESE);
    const asGeneral = nutriScore(cheese, NS_CATEGORY.GENERAL);
    expect(asCheese.positive).toBeGreaterThan(0);
    expect(asCheese.score).toBeLessThan(asGeneral.score);
  });

  it('высокая доля овощей возвращает белковые баллы в зачёт', () => {
    const stew = { calories: 400, protein: 12, fat: 20, saturatedFat: 9, sugars: 8, fibre: 5, salt: 2.4, fvlPercent: 85 };
    const result = nutriScore(stew);
    expect(result.negative).toBeGreaterThanOrEqual(11);
    expect(result.positive).toBeGreaterThan(5); // fvl 5 + клетчатка + белок
  });
});

describe('nutriScore: соль и энергия', () => {
  it('натрий в мг переводится в соль (×2.5)', () => {
    const fromSodium = nutriScore({ calories: 100, sodiumMg: 400 });
    const fromSalt = nutriScore({ calories: 100, salt: 1 });
    expect(fromSodium.score).toBe(fromSalt.score);
  });

  it('явно заданная соль важнее натрия', () => {
    const result = nutriScore({ calories: 100, salt: 0, sodiumMg: 9999 });
    expect(result.negative).toBeLessThan(5);
  });

  it('энергия в кДж имеет приоритет над килокалориями', () => {
    const fromKcal = nutriScore({ calories: 100 });
    const fromKj = nutriScore({ calories: 100, energyKj: 3350 });
    expect(fromKj.negative).toBeGreaterThan(fromKcal.negative);
  });
});

describe('nutriScore: граничные значения', () => {
  it('пустой объект не роняет расчёт', () => {
    const result = nutriScore({});
    expect(Number.isFinite(result.score)).toBe(true);
    expect(result.grade).toBe(GRADE.A);
  });

  it('вызов без аргументов работает', () => {
    expect(Number.isFinite(nutriScore().score)).toBe(true);
  });

  it('отрицательные нутриенты считаются нулями', () => {
    const negative = nutriScore({ calories: -500, sugars: -100, saturatedFat: -50, salt: -10 });
    const zero = nutriScore({ calories: 0, sugars: 0, saturatedFat: 0, salt: 0 });
    expect(negative.score).toBe(zero.score);
  });

  it('огромные значения упираются в максимум шкал', () => {
    const result = nutriScore({ calories: 1e9, sugars: 1e9, saturatedFat: 1e9, salt: 1e9 });
    expect(result.negative).toBe(10 + 15 + 10 + 20);
    expect(result.grade).toBe(GRADE.E);
    expect(result.quality).toBe(0);
  });

  it('NaN и строки не дают NaN на выходе', () => {
    const result = nutriScore({ calories: NaN, sugars: 'много', protein: undefined, salt: null });
    expect(Number.isFinite(result.score)).toBe(true);
    expect(Number.isFinite(result.quality)).toBe(true);
  });

  it('доля фруктов/овощей зажимается в 0..100%', () => {
    const over = nutriScore({ ...BROCCOLI, fvlPercent: 5000 });
    const exact = nutriScore({ ...BROCCOLI, fvlPercent: 100 });
    const under = nutriScore({ ...BROCCOLI, fvlPercent: -50 });
    const none = nutriScore({ ...BROCCOLI, fvlPercent: 0 });
    expect(over.score).toBe(exact.score);
    expect(under.score).toBe(none.score);
  });
});

describe('gradeFromScore', () => {
  it('пороги для еды', () => {
    expect(gradeFromScore(0)).toBe(GRADE.A);
    expect(gradeFromScore(0.99)).toBe(GRADE.A);
    expect(gradeFromScore(1)).toBe(GRADE.B);
    expect(gradeFromScore(2)).toBe(GRADE.B);
    expect(gradeFromScore(3)).toBe(GRADE.C);
    expect(gradeFromScore(10)).toBe(GRADE.C);
    expect(gradeFromScore(11)).toBe(GRADE.D);
    expect(gradeFromScore(18)).toBe(GRADE.D);
    expect(gradeFromScore(19)).toBe(GRADE.E);
  });

  it('пороги для напитков', () => {
    expect(gradeFromScore(2, true)).toBe(GRADE.B);
    expect(gradeFromScore(6, true)).toBe(GRADE.C);
    expect(gradeFromScore(9, true)).toBe(GRADE.D);
    expect(gradeFromScore(10, true)).toBe(GRADE.E);
  });

  it('мусор трактуется как 0', () => {
    expect(gradeFromScore(NaN)).toBe(GRADE.A);
  });
});

describe('qualityFromScore', () => {
  it('монотонно убывает при росте Nutri-Score', () => {
    let previous = 11;
    for (let score = -5; score <= 19; score += 2) {
      const quality = qualityFromScore(score);
      expect(quality).toBeLessThanOrEqual(previous);
      previous = quality;
    }
  });

  it('всегда в диапазоне 0..10', () => {
    for (const score of [-1000, -5, 0, 10, 19, 1000, NaN]) {
      const quality = qualityFromScore(score);
      expect(quality).toBeGreaterThanOrEqual(0);
      expect(quality).toBeLessThanOrEqual(10);
    }
  });

  it('края шкалы дают ровно 10 и 0', () => {
    expect(qualityFromScore(-5)).toBe(10);
    expect(qualityFromScore(19)).toBe(0);
    expect(qualityFromScore(-4, true)).toBe(10);
    expect(qualityFromScore(10, true)).toBe(0);
  });
});

describe('foodQuality', () => {
  it('берёт готовое значение из базы, если оно есть', () => {
    expect(foodQuality({ quality: 7, per100g: SUGAR })).toBe(7);
  });

  it('считает на лету, если готового нет', () => {
    expect(foodQuality({ per100g: SUGAR })).toBe(0);
    expect(foodQuality({ per100g: BROCCOLI })).toBe(10);
  });

  it('зажимает битое значение из базы', () => {
    expect(foodQuality({ quality: 99, per100g: SUGAR })).toBe(10);
    expect(foodQuality({ quality: -5, per100g: BROCCOLI })).toBe(0);
  });

  it('на пустом входе даёт нейтральные 5', () => {
    expect(foodQuality(null)).toBe(5);
    expect(foodQuality(undefined)).toBe(5);
  });
});
