/**
 * Категории продуктов.
 *
 * Вынесены в отдельный модуль, потому что их используют оба пласта каталога
 * (seed.js и seed-extra.js). Если бы они жили в seed.js, импорт получился бы
 * циклическим, и константа оказалась бы в мёртвой зоне на момент обращения.
 */

export const CATEGORY = {
  MEAT: 'meat',
  FISH: 'fish',
  DAIRY: 'dairy',
  GRAIN: 'grain',
  VEG: 'veg',
  FRUIT: 'fruit',
  NUTS: 'nuts',
  DRINK: 'drink',
  SWEET: 'sweet',
  FAST: 'fast',
  DISH: 'dish',
};

export const CATEGORY_LABELS = {
  ru: {
    [CATEGORY.MEAT]: 'Мясо и птица',
    [CATEGORY.FISH]: 'Рыба и морепродукты',
    [CATEGORY.DAIRY]: 'Молочное и яйца',
    [CATEGORY.GRAIN]: 'Крупы, хлеб, бобовые',
    [CATEGORY.VEG]: 'Овощи и зелень',
    [CATEGORY.FRUIT]: 'Фрукты и ягоды',
    [CATEGORY.NUTS]: 'Орехи, масла, соусы',
    [CATEGORY.DRINK]: 'Напитки',
    [CATEGORY.SWEET]: 'Сладкое',
    [CATEGORY.FAST]: 'Фастфуд',
    [CATEGORY.DISH]: 'Готовые блюда',
  },
  en: {
    [CATEGORY.MEAT]: 'Meat & poultry',
    [CATEGORY.FISH]: 'Fish & seafood',
    [CATEGORY.DAIRY]: 'Dairy & eggs',
    [CATEGORY.GRAIN]: 'Grains, bread, legumes',
    [CATEGORY.VEG]: 'Vegetables & greens',
    [CATEGORY.FRUIT]: 'Fruit & berries',
    [CATEGORY.NUTS]: 'Nuts, oils, sauces',
    [CATEGORY.DRINK]: 'Drinks',
    [CATEGORY.SWEET]: 'Sweets',
    [CATEGORY.FAST]: 'Fast food',
    [CATEGORY.DISH]: 'Cooked dishes',
  },
};

/** Порядок показа категорий в каталоге. */
export const CATEGORY_ORDER = [
  CATEGORY.DISH,
  CATEGORY.MEAT,
  CATEGORY.FISH,
  CATEGORY.DAIRY,
  CATEGORY.GRAIN,
  CATEGORY.VEG,
  CATEGORY.FRUIT,
  CATEGORY.NUTS,
  CATEGORY.DRINK,
  CATEGORY.SWEET,
  CATEGORY.FAST,
];
