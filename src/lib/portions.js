/**
 * Порции и количества.
 *
 * Главное правило приложения: пользователь ничего не считает. Он пишет
 * «полтарелки борща» или просто «яблоко», а перевести это в граммы — наша работа.
 *
 * Здесь три вещи:
 *   1. UNITS      — единицы измерения и их вес («тарелка», «кусок», «ложка»);
 *   2. MULTIPLIERS — множители словами («пол», «двойная», «немного»);
 *   3. таблицы веса порций по категориям и по конкретным продуктам.
 */

import { clamp, toNumber } from './calc.js';
import { CATEGORY } from '../data/seed.js';

/**
 * Единицы измерения.
 *
 * `grams` — фиксированный вес, если он не зависит от продукта (грамм, ложка).
 * `key`   — если вес зависит от продукта, смотрим его в таблице порций
 *           (кусок хлеба и кусок торта весят по-разному).
 */
export const UNITS = [
  { id: 'gram', grams: 1, words: ['г', 'гр', 'грамм', 'грамма', 'граммов', 'граммы', 'g'] },
  { id: 'kilogram', grams: 1000, words: ['кг', 'килограмм', 'килограмма', 'килограммов', 'kg'] },
  { id: 'milliliter', grams: 1, words: ['мл', 'миллилитр', 'миллилитра', 'миллилитров', 'ml'] },
  { id: 'liter', grams: 1000, words: ['л', 'литр', 'литра', 'литров', 'l'] },

  { id: 'piece', key: 'piece', words: ['шт', 'шт.', 'штука', 'штуки', 'штук', 'штучка', 'штучки'] },
  { id: 'slice', key: 'slice', words: ['кусок', 'куска', 'куски', 'кусков', 'кусочек', 'кусочка', 'кусочков', 'ломтик', 'ломтика', 'ломтиков'] },
  { id: 'plate', key: 'plate', words: ['тарелка', 'тарелки', 'тарелку', 'тарелок', 'миска', 'миски', 'миску'] },
  { id: 'glass', key: 'glass', words: ['стакан', 'стакана', 'стаканов', 'кружка', 'кружки', 'кружку', 'чашка', 'чашки', 'чашку', 'бокал', 'бокала'] },
  // У этих единиц есть и вес по умолчанию, и возможность переопределения:
  // ложка мёда (20 г) тяжелее ложки масла (10 г), а ложка сахара легче (10 г).
  { id: 'spoon', key: 'spoon', grams: 15, words: ['ложка', 'ложки', 'ложек', 'ложку', 'столовая'] },
  { id: 'teaspoon', key: 'teaspoon', grams: 5, words: ['чайная', 'чл', 'ч.л', 'ч.л.'] },
  { id: 'handful', key: 'handful', grams: 30, words: ['горсть', 'горсти', 'горстка', 'горстки', 'пригоршня'] },
  { id: 'portion', key: 'portion', words: ['порция', 'порции', 'порцию', 'порций'] },
  { id: 'pack', key: 'pack', words: ['пачка', 'пачки', 'пачку', 'упаковка', 'упаковки', 'упаковку', 'банка', 'банки', 'банку'] },
  { id: 'bottle', key: 'bottle', words: ['бутылка', 'бутылки', 'бутылку'] },
];

const UNIT_BY_WORD = new Map();
for (const unit of UNITS) {
  for (const word of unit.words) UNIT_BY_WORD.set(word, unit);
}

export function findUnit(word) {
  return UNIT_BY_WORD.get(String(word ?? '').toLowerCase()) ?? null;
}

/**
 * Множители словами. Порядок важен: более длинные формы проверяются первыми,
 * иначе «полтора» распознается как «пол».
 */
export const MULTIPLIERS = [
  { value: 1.5, words: ['полторы', 'полтора'] },
  { value: 0.5, words: ['половина', 'половину', 'половинка', 'половинку', 'пол'] },
  { value: 0.25, words: ['четверть', 'четвертинка', 'четвертинку'] },
  { value: 1 / 3, words: ['треть', 'трети'] },
  { value: 2, words: ['двойная', 'двойную', 'двойной', 'пара', 'парочка', 'пару'] },
  { value: 3, words: ['несколько', 'тройная', 'тройную'] },
  { value: 0.5, words: ['немного', 'немножко', 'чуть', 'чуточку', 'чутка', 'капельку', 'маленькая', 'маленький', 'мало'] },
  { value: 1.5, words: ['много', 'большая', 'большой', 'большую', 'полная', 'полную'] },
  { value: 1, words: ['целый', 'целая', 'целую', 'один', 'одна', 'одну', 'одно'] },
];

/** Числительные словами — люди пишут «два яйца» чаще, чем «2 яйца». */
export const WORD_NUMBERS = {
  один: 1, одна: 1, одно: 1, одну: 1,
  два: 2, две: 2, двух: 2,
  три: 3, трёх: 3, трех: 3,
  четыре: 4, четырёх: 4, четырех: 4,
  пять: 5, пяти: 5,
  шесть: 6, шести: 6,
  семь: 7, семи: 7,
  восемь: 8, восьми: 8,
  девять: 9, девяти: 9,
  десять: 10, десяти: 10,
  дюжина: 12,
};

/**
 * Вес порций по категориям — используется, когда для продукта нет своей таблицы.
 * `default` — сколько граммов подставить, если человек вообще не назвал количество.
 */
export const CATEGORY_PORTIONS = {
  [CATEGORY.MEAT]: { default: 150, piece: 150, portion: 150, slice: 50, plate: 200, pack: 300 },
  [CATEGORY.FISH]: { default: 150, piece: 150, portion: 150, slice: 50, plate: 200, pack: 200 },
  [CATEGORY.DAIRY]: { default: 100, piece: 100, portion: 100, slice: 25, glass: 250, plate: 200, pack: 200 },
  [CATEGORY.GRAIN]: { default: 150, piece: 100, portion: 150, slice: 30, plate: 200, pack: 400 },
  [CATEGORY.VEG]: { default: 100, piece: 100, portion: 100, slice: 30, plate: 150, pack: 400 },
  [CATEGORY.FRUIT]: { default: 150, piece: 150, portion: 150, slice: 40, plate: 200, pack: 300 },
  [CATEGORY.NUTS]: { default: 30, piece: 5, portion: 30, handful: 30, pack: 100 },
  [CATEGORY.DRINK]: { default: 250, glass: 250, piece: 250, portion: 250, bottle: 500, pack: 1000 },
  [CATEGORY.SWEET]: { default: 50, piece: 40, portion: 50, slice: 80, plate: 150, pack: 100 },
  [CATEGORY.FAST]: { default: 200, piece: 200, portion: 200, slice: 120, plate: 300, pack: 200 },
  [CATEGORY.DISH]: { default: 250, piece: 150, portion: 250, slice: 100, plate: 300, pack: 400 },
};

/**
 * Переопределения для конкретных продуктов.
 *
 * Значения — обычные бытовые порции: одно яйцо, один банан, кусок хлеба.
 * Именно они дают приемлемую точность, когда человек не назвал количество.
 */
export const FOOD_PORTIONS = {
  // Мясо, которое считают штуками. Вес — съедобная часть без кости:
  // голень около 90 г, бедро крупнее. Без этих значений «2 куриные ножки»
  // брали порцию из категории мяса (150 г) и давали 300 г вместо 180.
  chicken_thigh: { piece: 90, portion: 150, default: 150 },
  chicken_breast: { piece: 150, portion: 150, default: 150 },
  cutlet_chicken: { piece: 90, default: 90 },
  sausage: { piece: 50, default: 100 },
  shashlik_pork: { piece: 40, portion: 200, default: 200 },

  // Яйца и молочное
  egg: { piece: 55, default: 110 },
  egg_white: { piece: 33, default: 66 },
  milk_25: { glass: 250, default: 250 },
  milk_32: { glass: 250, default: 250 },
  kefir_1: { glass: 250, default: 250 },
  greek_yogurt: { piece: 150, pack: 150, default: 150 },
  yogurt_fruit: { piece: 125, pack: 125, default: 125 },
  cottage_5: { pack: 180, portion: 150, default: 150 },
  cottage_9: { pack: 180, portion: 150, default: 150 },
  cheese_russian: { slice: 20, default: 40 },
  mozzarella: { slice: 25, default: 50 },
  feta: { slice: 25, default: 50 },
  butter: { spoon: 10, slice: 8, default: 10 },
  sour_cream_20: { spoon: 25, default: 30 },
  cream_cheese: { spoon: 20, default: 30 },

  // Хлеб и крупы
  bread_white: { slice: 30, piece: 30, default: 60 },
  bread_rye: { slice: 35, piece: 35, default: 70 },
  bread_whole: { slice: 35, piece: 35, default: 70 },
  oatmeal_cooked: { plate: 250, portion: 250, default: 250 },
  oatmeal_dry: { spoon: 15, portion: 60, default: 60 },
  buckwheat_cooked: { plate: 200, portion: 200, default: 200 },
  rice_white_cooked: { plate: 200, portion: 200, default: 200 },
  rice_brown_cooked: { plate: 200, portion: 200, default: 200 },
  quinoa_cooked: { plate: 200, portion: 200, default: 200 },
  pasta_cooked: { plate: 250, portion: 250, default: 250 },
  pasta_durum: { plate: 250, portion: 250, default: 250 },
  potato_boiled: { piece: 100, portion: 200, default: 200 },
  potato_fried: { portion: 200, plate: 200, default: 200 },
  lentils_cooked: { plate: 200, portion: 200, default: 200 },
  chickpeas_cooked: { plate: 200, portion: 200, default: 200 },
  granola: { portion: 50, spoon: 15, default: 50 },
  cornflakes: { portion: 40, plate: 40, default: 40 },

  // Овощи и фрукты — штука это конкретный плод
  cucumber: { piece: 100, default: 100 },
  tomato: { piece: 120, default: 120 },
  bell_pepper: { piece: 150, default: 150 },
  onion: { piece: 90, default: 50 },
  carrot: { piece: 80, default: 80 },
  zucchini: { piece: 250, default: 150 },
  eggplant: { piece: 250, default: 150 },
  avocado: { piece: 200, default: 100 },
  apple: { piece: 180, default: 180 },
  banana: { piece: 120, default: 120 },
  orange: { piece: 150, default: 150 },
  mandarin: { piece: 70, default: 140 },
  pear: { piece: 170, default: 170 },
  peach: { piece: 150, default: 150 },
  kiwi: { piece: 75, default: 75 },
  grapes: { handful: 80, default: 150 },
  strawberry: { piece: 15, handful: 100, default: 150 },
  blueberry: { handful: 70, default: 100 },
  watermelon: { slice: 300, default: 300 },
  pineapple: { slice: 80, default: 150 },
  dates: { piece: 8, handful: 40, default: 30 },
  raisins: { handful: 30, spoon: 12, default: 30 },

  // Орехи и масла
  almonds: { piece: 1.2, handful: 30, default: 30 },
  walnuts: { piece: 5, handful: 30, default: 30 },
  cashew: { piece: 1.5, handful: 30, default: 30 },
  peanuts: { handful: 30, default: 30 },
  peanut_butter: { spoon: 20, default: 20 },
  olive_oil: { spoon: 14, teaspoon: 5, default: 14 },
  sunflower_oil: { spoon: 14, teaspoon: 5, default: 14 },
  mayonnaise: { spoon: 15, default: 20 },
  ketchup: { spoon: 15, default: 20 },
  seeds_sunflower: { handful: 30, default: 30 },

  // Напитки
  water: { glass: 250, bottle: 500, default: 250 },
  coffee_black: { glass: 200, piece: 200, default: 200 },
  coffee_milk: { glass: 250, piece: 250, default: 250 },
  tea: { glass: 250, piece: 250, default: 250 },
  juice_orange: { glass: 250, default: 250 },
  cola: { glass: 250, bottle: 500, pack: 330, default: 330 },
  cola_zero: { glass: 250, bottle: 500, pack: 330, default: 330 },
  beer: { glass: 500, bottle: 500, default: 500 },
  wine_dry: { glass: 150, bottle: 750, default: 150 },
  energy_drink: { pack: 250, default: 250 },
  protein_shake: { glass: 300, portion: 300, default: 300 },

  // Сладкое
  sugar: { spoon: 10, teaspoon: 5, default: 10 },
  honey: { spoon: 20, teaspoon: 7, default: 20 },
  chocolate_dark: { slice: 10, pack: 100, default: 30 },
  chocolate_milk: { slice: 10, pack: 100, default: 30 },
  cookies: { piece: 15, default: 45 },
  cake: { slice: 120, piece: 120, default: 120 },
  ice_cream: { portion: 100, piece: 70, default: 100 },
  croissant: { piece: 60, default: 60 },
  donut: { piece: 60, default: 60 },
  jam: { spoon: 20, default: 30 },
  protein_bar: { piece: 60, pack: 60, default: 60 },

  // Фастфуд
  burger: { piece: 220, default: 220 },
  cheeseburger: { piece: 200, default: 200 },
  fries: { portion: 150, pack: 150, default: 150 },
  pizza: { slice: 120, piece: 120, portion: 300, default: 240 },
  shawarma: { piece: 300, default: 300 },
  hot_dog: { piece: 150, default: 150 },
  nuggets: { piece: 18, portion: 110, default: 110 },
  chips: { pack: 100, handful: 25, default: 50 },
  sushi_roll: { piece: 35, portion: 210, default: 210 },

  // Блюда
  borsch: { plate: 300, default: 300 },
  chicken_soup: { plate: 300, default: 300 },
  olivier: { plate: 200, portion: 150, default: 150 },
  greek_salad: { plate: 200, portion: 200, default: 200 },
  caesar: { plate: 250, portion: 250, default: 250 },
  pelmeni: { piece: 13, portion: 250, plate: 250, default: 250 },
  syrniki: { piece: 60, portion: 180, default: 180 },
  omelette: { portion: 180, plate: 180, default: 180 },
  scrambled_eggs: { portion: 120, piece: 60, default: 120 },
  plov: { plate: 300, portion: 250, default: 250 },
  cutlet_chicken: { piece: 90, portion: 90, default: 90 },
  pancakes: { piece: 50, portion: 150, default: 150 },
  buckwheat_chicken: { plate: 300, portion: 300, default: 300 },
  pasta_bolognese: { plate: 300, portion: 300, default: 300 },
  sandwich_ham: { piece: 100, default: 100 },
};

/** Разумные пределы: одной записью нельзя съесть 20 кг. */
const PORTION_LIMITS = { min: 1, max: 5000 };

/**
 * Сколько граммов в одной единице `unitKey` для данного продукта.
 * Порядок поиска: таблица продукта → таблица категории → «порция» → 100 г.
 */
/**
 * Вес единицы, заданный явно для этого продукта или его категории.
 * В отличие от `unitWeight`, ничего не додумывает: нет записи — возвращает null.
 */
function explicitUnitWeight(food, unitKey) {
  const perFood = FOOD_PORTIONS[food?.id];
  if (perFood && Number.isFinite(perFood[unitKey])) return perFood[unitKey];

  const perCategory = CATEGORY_PORTIONS[food?.category];
  if (perCategory && Number.isFinite(perCategory[unitKey])) return perCategory[unitKey];

  return null;
}

export function unitWeight(food, unitKey) {
  const perFood = FOOD_PORTIONS[food?.id];
  if (perFood && Number.isFinite(perFood[unitKey])) return perFood[unitKey];

  const perCategory = CATEGORY_PORTIONS[food?.category];
  if (perCategory && Number.isFinite(perCategory[unitKey])) return perCategory[unitKey];

  if (perFood && Number.isFinite(perFood.portion)) return perFood.portion;
  if (perCategory && Number.isFinite(perCategory.portion)) return perCategory.portion;

  return 100;
}

/** Порция по умолчанию: столько граммов запишем, если количество вообще не названо. */
export function defaultPortion(food) {
  const perFood = FOOD_PORTIONS[food?.id];
  if (perFood && Number.isFinite(perFood.default)) return perFood.default;

  const perCategory = CATEGORY_PORTIONS[food?.category];
  if (perCategory && Number.isFinite(perCategory.default)) return perCategory.default;

  return 100;
}

/**
 * Итоговый вес в граммах.
 *
 * @param food     продукт из каталога
 * @param amount   { value, unit, multiplier } — результат разбора текста
 *                 value      — число («2» в «2 куска»), null если не названо
 *                 unit       — объект единицы из UNITS, null если не названа
 *                 multiplier — словесный множитель («пол» → 0.5), по умолчанию 1
 */
/**
 * Похоже ли слово на единственное число.
 *
 * Русские существительные во множественном почти всегда оканчиваются на
 * ы/и/а/я. Точной морфологии здесь не нужно — важно отличить «наггетс»
 * от «наггетсы», чтобы одна штука не превратилась в целую порцию.
 */
/** Выше этого веса «одна штука» перестаёт быть осмысленной порцией. */
const SINGLE_PIECE_MAX_G = 100;

function looksSingular(word) {
  const w = String(word ?? '').toLowerCase();
  if (w.length < 3) return false;
  // Признак множественного — только «ы» и «и»: наггетсы, ножки, котлеты.
  // Окончание «а»/«я» брать нельзя, на них оканчиваются и единственные
  // женского рода — ножкА, котлетА, сосискА, — иначе одна ножка
  // превращается в целую порцию.
  return !/[ыи]$/.test(w);
}

export function resolveGrams(food, amount = {}, { words = [] } = {}) {
  const multiplier = Number.isFinite(amount.multiplier) ? amount.multiplier : 1;
  const value = Number.isFinite(amount.value) ? amount.value : null;
  const unit = amount.unit ?? null;

  /*
   * Штучный продукт, названный в единственном числе без количества, — это одна штука.
   *
   * «Наггетс» превращался в порцию 110 г, то есть примерно в шесть наггетсов:
   * подставлялась порция по умолчанию, а человек написал один. При этом
   * «наггетсы» во множественном по-прежнему означают порцию, а не одну штуку.
   */
  if (value === null && !unit) {
    // Только вес штуки, заданный для самого продукта. Категорийное значение
    // не годится: у круп в категории прописана «штука» в 100 г, из-за чего
    // «много макарон» превращалось в 150 г вместо 375 — макароны штуками не едят.
    const perFood = FOOD_PORTIONS[food?.id];
    const pieceWeight = perFood && Number.isFinite(perFood.piece) ? perFood.piece : null;
    const head = [...words].reverse().find((word) => String(word).length > 3);
    // Порог обязателен. Штучность имеет смысл только для мелкой еды: наггетс 18 г,
    // печенье 15 г, яйцо 55 г. У «гречки с курицей» тоже прописана штука — 150 г,
    // но это половина порции, а не «одна гречка», и без порога фраза
    // «гречка с курицей» ужималась вдвое.
    if (pieceWeight !== null && pieceWeight <= SINGLE_PIECE_MAX_G && head && looksSingular(head)) {
      return clamp(Math.round(pieceWeight * multiplier), PORTION_LIMITS.min, PORTION_LIMITS.max);
    }
  }

  let grams;

  // Порядок важен: сначала вес единицы, заданный для конкретного продукта
  // (ложка мёда — 20 г), потом фиксированный вес единицы (ложка вообще — 15 г),
  // и только потом общая таблица порций.
  const perFood = unit?.key ? explicitUnitWeight(food, unit.key) : null;

  if (perFood !== null) {
    grams = (value ?? 1) * perFood;
  } else if (unit && Number.isFinite(unit.grams)) {
    // Явная мера веса или объёма: «150 г», «пол-литра».
    grams = (value ?? 1) * unit.grams;
  } else if (unit && unit.key) {
    // Бытовая мера: «2 куска», «полтарелки».
    grams = (value ?? 1) * unitWeight(food, unit.key);
  } else if (value !== null) {
    // Число без единицы: «2 яблока» — считаем штуками.
    grams = value * unitWeight(food, 'piece');
  } else {
    // Ничего не названо: «съел борщ».
    grams = defaultPortion(food);
  }

  return clamp(Math.round(grams * multiplier), PORTION_LIMITS.min, PORTION_LIMITS.max);
}

/**
 * Человеческая подпись порции для карточки: «2 куска · 60 г».
 * Если единица не названа, показываем только граммы.
 */
export function formatPortion(amount, grams, lang = 'ru') {
  const rounded = Math.round(toNumber(grams, 0));
  if (!amount?.unit || Number.isFinite(amount.unit.grams)) return `${rounded} ${lang === 'ru' ? 'г' : 'g'}`;

  const count = (amount.value ?? 1) * (Number.isFinite(amount.multiplier) ? amount.multiplier : 1);
  const pretty = Number.isInteger(count) ? String(count) : String(Math.round(count * 100) / 100);
  return `${pretty} × ${amount.unit.words[0]} · ${rounded} ${lang === 'ru' ? 'г' : 'g'}`;
}
