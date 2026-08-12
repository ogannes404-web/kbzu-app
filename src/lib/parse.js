/**
 * Разбор описания еды на естественном языке.
 *
 * Вход:  «съел полтарелки борща, 2 куска хлеба и яблоко»
 * Выход: три позиции с продуктами, граммами и посчитанным КБЖУ.
 *
 * Пользователь не обязан указывать количество, единицы или точные названия.
 * Всё, чего он не сказал, достраивается из таблиц порций (portions.js).
 *
 * Работает офлайн и мгновенно. Там, где разобрать не удалось, позиция
 * возвращается в `unmatched` — интерфейс предложит уточнить, а не подставит
 * наугад случайный продукт.
 */

import { FOODS, getFood } from './foods.js';
import { findUnit, MULTIPLIERS, WORD_NUMBERS, resolveGrams } from './portions.js';
import { scaleByGrams, clamp } from './calc.js';

/** Слова-связки, которые не несут информации о еде. */
const STOP_WORDS = new Set([
  'съел', 'съела', 'ел', 'ела', 'поел', 'поела', 'кушал', 'кушала', 'ем',
  'выпил', 'выпила', 'пил', 'пила', 'пью',
  'завтрак', 'обед', 'ужин', 'перекус', 'завтракал', 'обедал', 'ужинал',
  'сегодня', 'вчера', 'утром', 'днем', 'вечером', 'ночью',
  'было', 'было-то', 'примерно', 'около', 'где-то', 'вроде', 'наверное',
  'ещё', 'еще', 'плюс', 'также', 'потом', 'затем', 'и', 'а', 'на', 'в', 'во', 'по',
  'из', 'от', 'до', 'это', 'был', 'была', 'мой', 'моя',
]);

/**
 * Синонимы и разговорные названия → id продукта.
 * Люди пишут «греча» и «картошка», а не «Гречка отварная» и «Картофель отварной».
 */
const SYNONYMS = {
  // Мясо и рыба
  курица: 'chicken_breast',
  курочка: 'chicken_breast',
  куриная: 'chicken_breast',
  грудка: 'chicken_breast',
  'куриная грудка': 'chicken_breast',
  'куриное филе': 'chicken_breast',
  филе: 'chicken_breast',
  бедро: 'chicken_thigh',
  бедрышки: 'chicken_thigh',
  говядина: 'beef_lean',
  мясо: 'beef_lean',
  фарш: 'beef_ground',
  свинина: 'pork',
  сало: 'pork_belly',
  колбаса: 'salami',
  сосиска: 'sausage',
  сосиски: 'sausage',
  ветчина: 'ham',
  печень: 'liver_beef',
  печенка: 'liver_beef',
  рыба: 'cod',
  красная: 'salmon',
  семга: 'salmon',
  сёмга: 'salmon',
  форель: 'salmon',
  селедка: 'herring',
  селёдка: 'herring',
  креветка: 'shrimp',
  крабовые: 'crab_sticks',
  икра: 'caviar_red',

  // Молочное
  молоко: 'milk_25',
  кефир: 'kefir_1',
  творог: 'cottage_5',
  йогурт: 'greek_yogurt',
  сыр: 'cheese_russian',
  сырок: 'cheese_russian',
  сметана: 'sour_cream_20',
  масло: 'butter',
  'сливочное масло': 'butter',
  'оливковое масло': 'olive_oil',
  'подсолнечное масло': 'sunflower_oil',
  'растительное масло': 'sunflower_oil',
  яйцо: 'egg',
  яйца: 'egg',
  яиц: 'egg',

  // Крупы и хлеб
  греча: 'buckwheat_cooked',
  гречка: 'buckwheat_cooked',
  гречневая: 'buckwheat_cooked',
  рис: 'rice_white_cooked',
  рисовая: 'rice_white_cooked',
  овсянка: 'oatmeal_cooked',
  овсяная: 'oatmeal_cooked',
  каша: 'oatmeal_cooked',
  геркулес: 'oatmeal_cooked',
  макароны: 'pasta_cooked',
  паста: 'pasta_cooked',
  спагетти: 'pasta_cooked',
  вермишель: 'pasta_cooked',
  хлеб: 'bread_white',
  булка: 'bread_white',
  батон: 'bread_white',
  хлебец: 'bread_whole',
  картошка: 'potato_boiled',
  картофель: 'potato_boiled',
  пюре: 'potato_boiled',
  чечевица: 'lentils_cooked',
  нут: 'chickpeas_cooked',
  фасоль: 'beans_canned',
  хлопья: 'cornflakes',

  // Овощи и фрукты
  огурец: 'cucumber',
  огурцы: 'cucumber',
  помидор: 'tomato',
  помидоры: 'tomato',
  томат: 'tomato',
  капуста: 'cabbage',
  морковь: 'carrot',
  морковка: 'carrot',
  перец: 'bell_pepper',
  лук: 'onion',
  кабачок: 'zucchini',
  баклажан: 'eggplant',
  грибы: 'mushrooms',
  шампиньоны: 'mushrooms',
  кукуруза: 'corn_canned',
  горошек: 'peas_green',
  свекла: 'beet_boiled',
  свёкла: 'beet_boiled',
  шпинат: 'spinach',
  зелень: 'lettuce',
  салат: 'lettuce',
  яблоко: 'apple',
  яблоки: 'apple',
  банан: 'banana',
  апельсин: 'orange',
  мандарин: 'mandarin',
  груша: 'pear',
  виноград: 'grapes',
  клубника: 'strawberry',
  черника: 'blueberry',
  арбуз: 'watermelon',
  ананас: 'pineapple',
  персик: 'peach',
  финики: 'dates',
  изюм: 'raisins',

  // Орехи, напитки, сладкое
  орехи: 'walnuts',
  миндаль: 'almonds',
  кешью: 'cashew',
  арахис: 'peanuts',
  семечки: 'seeds_sunflower',
  майонез: 'mayonnaise',
  кетчуп: 'ketchup',
  вода: 'water',
  водичка: 'water',
  кофе: 'coffee_black',
  капучино: 'coffee_milk',
  латте: 'coffee_milk',
  американо: 'coffee_black',
  чай: 'tea',
  сок: 'juice_orange',
  кола: 'cola',
  'кока-кола': 'cola',
  'кока кола': 'cola',
  пепси: 'cola',
  пиво: 'beer',
  вино: 'wine_dry',
  протеин: 'protein_shake',
  сахар: 'sugar',
  мед: 'honey',
  мёд: 'honey',
  шоколад: 'chocolate_milk',
  шоколадка: 'chocolate_milk',
  конфета: 'chocolate_milk',
  печенье: 'cookies',
  торт: 'cake',
  пирожное: 'cake',
  мороженое: 'ice_cream',
  круассан: 'croissant',
  пончик: 'donut',
  варенье: 'jam',
  джем: 'jam',
  батончик: 'protein_bar',

  // Фастфуд и блюда
  бургер: 'burger',
  гамбургер: 'burger',
  чизбургер: 'cheeseburger',
  фри: 'fries',
  картофельфри: 'fries',
  пицца: 'pizza',
  шаурма: 'shawarma',
  шаверма: 'shawarma',
  хотдог: 'hot_dog',
  наггетсы: 'nuggets',
  чипсы: 'chips',
  роллы: 'sushi_roll',
  суши: 'sushi_roll',
  борщ: 'borsch',
  суп: 'chicken_soup',
  бульон: 'chicken_soup',
  оливье: 'olivier',
  цезарь: 'caesar',
  пельмени: 'pelmeni',
  сырники: 'syrniki',
  омлет: 'omelette',
  яичница: 'scrambled_eggs',
  плов: 'plov',
  котлета: 'cutlet_chicken',
  котлеты: 'cutlet_chicken',
  блины: 'pancakes',
  блинчики: 'pancakes',
  оладьи: 'pancakes',
  бутерброд: 'sandwich_ham',
  сэндвич: 'sandwich_ham',
};

/** Окончания для примитивного стемминга. Длинные проверяются первыми. */
const ENDINGS = [
  'ами', 'ями', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ыми',
  'ах', 'ях', 'ов', 'ев', 'ей', 'ам', 'ям', 'ом', 'ем', 'ой', 'ую', 'юю',
  'ые', 'ие', 'ый', 'ий', 'ая', 'яя', 'ое', 'ее', 'ью',
  'а', 'я', 'о', 'е', 'у', 'ю', 'и', 'ы', 'ь',
];

/**
 * Грубый стеммер: отрезает падежное окончание, если после него остаётся
 * не меньше четырёх букв. Полноценная морфология здесь избыточна — задача
 * лишь свести «борща», «борщом» и «борщ» к одной основе.
 */
export function stem(word) {
  const w = String(word ?? '').toLowerCase().replace(/ё/g, 'е');
  if (w.length <= 3) return w;
  for (const ending of ENDINGS) {
    // Остаток не короче трёх букв: иначе «воды» и «вода» не сойдутся к «вод».
    if (w.endsWith(ending) && w.length - ending.length >= 3) {
      return w.slice(0, -ending.length);
    }
  }
  return w;
}

function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[–—]/g, '-')
    // Запятая внутри числа — десятичный разделитель, а не разделитель списка.
    // Без этого «0,5 кг картошки» распадается на «0» и «5 кг картошки».
    .replace(/(\d)\s*,\s*(\d)/g, '$1.$2')
    // Перенос строки — такой же разделитель блюд, как запятая.
    .replace(/[\r\n]+/g, ',')
    .replace(/[^\wа-я0-9.,;+/\-\s]/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** Индекс основ по продуктам: строится один раз при загрузке модуля. */
const FOOD_STEMS = FOODS.map((food) => ({
  food,
  stems: normalize(food.name.ru).split(' ').map(stem).filter((s) => s.length > 2),
}));

const SYNONYM_STEMS = new Map();
for (const [phrase, id] of Object.entries(SYNONYMS)) {
  if (phrase.includes(' ')) continue;
  SYNONYM_STEMS.set(stem(phrase), id);
}

/* ─────────────────────── разбор количества ─────────────────────── */

/**
 * Вытаскивает из набора слов число, единицу измерения и словесный множитель.
 * Возвращает { amount, rest } — остаток слов и есть название продукта.
 */
export function parseAmount(words) {
  let value = null;
  let unit = null;
  let multiplier = null;
  const rest = [];

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];

    // Дробь вида «1/2»
    const fraction = word.match(/^(\d+)\/(\d+)$/);
    if (fraction) {
      const denominator = Number(fraction[2]);
      if (denominator !== 0) value = Number(fraction[1]) / denominator;
      continue;
    }

    // Обычное число, в том числе «0,5»
    const numeric = word.match(/^(\d+(?:[.,]\d+)?)$/);
    if (numeric) {
      value = Number(numeric[1].replace(',', '.'));
      continue;
    }

    // «300г» слитно
    const glued = word.match(/^(\d+(?:[.,]\d+)?)([а-я]+)$/);
    if (glued) {
      const gluedUnit = findUnit(glued[2]);
      if (gluedUnit) {
        value = Number(glued[1].replace(',', '.'));
        unit = gluedUnit;
        continue;
      }
    }

    if (WORD_NUMBERS[word] !== undefined) {
      value = WORD_NUMBERS[word];
      continue;
    }

    const foundUnit = findUnit(word);
    if (foundUnit) {
      unit = foundUnit;
      continue;
    }

    const foundMultiplier = matchMultiplier(word);
    if (foundMultiplier) {
      multiplier = (multiplier ?? 1) * foundMultiplier.value;
      // «полтарелки» — множитель слитно с единицей.
      if (foundMultiplier.rest) {
        const restUnit = findUnit(foundMultiplier.rest);
        if (restUnit) unit = restUnit;
        else rest.push(foundMultiplier.rest);
      }
      continue;
    }

    if (!STOP_WORDS.has(word)) rest.push(word);
  }

  return { amount: { value, unit, multiplier: multiplier ?? 1 }, rest };
}

/** Ищет словесный множитель, в том числе сросшийся с единицей («полтарелки»). */
function matchMultiplier(word) {
  for (const entry of MULTIPLIERS) {
    for (const form of entry.words) {
      if (word === form) return { value: entry.value, rest: null };
      // «пол» приклеивается к следующему слову: полтарелки, полстакана, пол-литра
      if (form === 'пол' && word.length > 3 && (word.startsWith('пол') || word.startsWith('пол-'))) {
        const rest = word.replace(/^пол-?/, '');
        if (rest.length >= 2) return { value: 0.5, rest };
      }
    }
  }
  return null;
}

/* ─────────────────────── подбор продукта ─────────────────────── */

/**
 * Ищет продукт по набору слов. Возвращает { food, confidence } либо null.
 * Уверенность нужна интерфейсу: на низкой мы просим подтвердить, а не молча пишем в дневник.
 */
export function matchFood(words) {
  if (words.length === 0) return null;

  const phrase = words.join(' ');
  const candidates = [];

  // 1. Точное совпадение с многословным синонимом: «куриная грудка»
  if (SYNONYMS[phrase]) {
    const food = getFood(SYNONYMS[phrase]);
    if (food) {
      candidates.push({ food, confidence: 0.95, matchedWords: words.length, used: new Set(words.map(stem)) });
    }
  }

  // 2. Однословный синоним по основе: «греча», «картошка»
  for (const word of words) {
    const id = SYNONYM_STEMS.get(stem(word));
    if (id) {
      const food = getFood(id);
      // Уверенность выше максимума каталожного совпадения: при равном числе
      // объяснённых слов разговорное название должно побеждать похожее по
      // написанию блюдо из каталога.
      if (food) candidates.push({ food, confidence: 0.96, matchedWords: 1, used: new Set([stem(word)]) });
      break;
    }
  }

  // 3. Совпадение основ с названиями каталога
  const queryStems = words.map(stem).filter((s) => s.length > 2);

  let best = null;
  for (const entry of FOOD_STEMS) {
    if (entry.stems.length === 0) continue;

    let matched = 0;
    const used = new Set();
    for (const foodStem of entry.stems) {
      const hit = queryStems.find((q) => stemsMatch(q, foodStem));
      if (hit !== undefined) {
        matched += 1;
        used.add(hit);
      }
    }
    if (matched === 0) continue;

    // Доля совпавших слов названия, со штрафом за лишние слова в запросе.
    const coverage = matched / entry.stems.length;
    const precision = matched / queryStems.length;
    const score = coverage * 0.7 + precision * 0.3;

    if (!best || score > best.score) best = { food: entry.food, score, matched, used };
  }

  if (best && best.score >= 0.35) {
    candidates.push({
      food: best.food,
      confidence: clamp(best.score, 0, 0.95),
      matchedWords: best.matched,
      used: best.used,
    });
  }

  if (candidates.length === 0) return null;

  /**
   * Побеждает вариант, объясняющий больше слов запроса: «гречка с курицей» —
   * это отдельное блюдо, а не просто гречка. При равенстве выигрывает синоним:
   * «пасты» — это макароны, а не пастила, и «макарон» — тоже макароны,
   * хотя в каталоге есть печенье с ровно таким же названием.
   */
  return candidates.reduce((a, b) => {
    if (b.matchedWords !== a.matchedWords) return b.matchedWords > a.matchedWords ? b : a;
    return b.confidence > a.confidence ? b : a;
  });
}

/**
 * Совпадение основ.
 *
 * Префиксное совпадение разрешаем только при разнице в одну букву — она
 * покрывает огрехи стемминга («помидор» / «помидоры»), но не даёт «паст»
 * зацепить «пастилу», а «сыр» — «сырники».
 */
function stemsMatch(queryStem, foodStem) {
  if (queryStem === foodStem) return true;
  const longer = queryStem.length >= foodStem.length ? queryStem : foodStem;
  const shorter = queryStem.length >= foodStem.length ? foodStem : queryStem;
  return longer.startsWith(shorter) && longer.length - shorter.length <= 1;
}

/* ─────────────────────── разбор всей фразы ─────────────────────── */

/**
 * Разделители между блюдами.
 *
 * Границу слова `\b` использовать нельзя: в JavaScript она определена через `\w`,
 * то есть только для латиницы, и `\bи\b` в русском тексте не сработает.
 * Поэтому союзы режем по окружающим пробелам.
 */
const HARD_SEPARATORS = /[,;+\n]/;
const SOFT_SEPARATORS = /\s+(?:и|плюс|еще|также|потом|затем|а\s+также)\s+/;

export function parseMeal(text) {
  const normalized = normalize(text);
  if (normalized === '') return { items: [], unmatched: [], total: emptyTotal() };

  const fragments = normalized
    .split(HARD_SEPARATORS)
    .flatMap((part) => part.split(SOFT_SEPARATORS))
    .map((f) => f.trim())
    .filter(Boolean);

  const items = [];
  const unmatched = [];

  for (const fragment of fragments) {
    const parsed = parseFragment(fragment);
    if (parsed.items.length > 0) {
      items.push(...parsed.items);
      // Даже когда продукт найден, часть фразы могла остаться непонятой.
      // Молча проглатывать её нельзя: итог получится заниженным без предупреждения.
      for (const item of parsed.items) {
        if (item.leftover?.length > 0) unmatched.push(item.leftover.join(' '));
      }
    } else if (fragment.split(' ').some((w) => !STOP_WORDS.has(w))) {
      unmatched.push(fragment);
    }
  }

  return { items, unmatched, total: sumItems(items) };
}

/**
 * Разбирает один фрагмент. Сначала пробует целиком: «гречка с курицей» —
 * это отдельное блюдо в каталоге. Если целиком не узнаётся, режет по «с»
 * и разбирает части по отдельности.
 */
function parseFragment(fragment) {
  const whole = buildItem(fragment);
  if (whole && whole.confidence >= 0.8) return { items: [whole] };

  if (/\sс\s/.test(fragment)) {
    const parts = fragment.split(/\sс\s/).map((p) => p.trim()).filter(Boolean);
    const parsed = parts.map(buildItem).filter(Boolean);
    // Разбивать имеет смысл, только если так узнаётся больше, чем целиком.
    if (parsed.length > 1) return { items: parsed };
  }

  return { items: whole ? [whole] : [] };
}

/**
 * Слова, которые не объяснены ни количеством, ни найденным продуктом.
 *
 * Ловит самый неприятный случай разбора: во фразе «фалафель в лаваше»
 * находится лаваш, а фалафель — главное блюдо — молча пропадает, и человек
 * видит правдоподобный, но сильно заниженный итог. Такой остаток надо показать.
 */
function leftoverWords(words, used) {
  return words.filter((word) => {
    if (STOP_WORDS.has(word)) return false;
    if (word.length <= 3) return false;
    const wordStem = stem(word);
    for (const usedStem of used ?? []) {
      if (stemsMatch(wordStem, usedStem)) return false;
    }
    return true;
  });
}

function buildItem(fragment) {
  const words = fragment.split(' ').filter(Boolean);
  const { amount, rest } = parseAmount(words);
  const match = matchFood(rest);
  if (!match) return null;

  const grams = resolveGrams(match.food, amount);
  const nutrients = scaleByGrams(match.food.per100g, grams);

  return {
    id: `${match.food.id}-${Math.random().toString(36).slice(2, 8)}`,
    foodId: match.food.id,
    name: match.food.name.ru,
    emoji: match.food.emoji,
    grams,
    amount,
    quality: match.food.quality,
    qualityConfident: match.food.qualityConfident,
    confidence: match.confidence,
    /**
     * true — количество человек назвал сам, хоть числом, хоть словом
     * («немного», «двойная»). false — подставлена порция по умолчанию,
     * и интерфейс предложит уточнить.
     */
    explicitAmount: amount.value !== null || amount.unit !== null || amount.multiplier !== 1,
    /** Слова фрагмента, оставшиеся без объяснения — их покажем как непонятые. */
    leftover: leftoverWords(rest, match.used),
    ...nutrients,
    rawText: fragment,
  };
}

function emptyTotal() {
  return { calories: 0, protein: 0, fat: 0, carbs: 0 };
}

export function sumItems(items) {
  return (items ?? []).reduce(
    (acc, item) => ({
      calories: acc.calories + (item.calories ?? 0),
      protein: acc.protein + (item.protein ?? 0),
      fat: acc.fat + (item.fat ?? 0),
      carbs: acc.carbs + (item.carbs ?? 0),
    }),
    emptyTotal(),
  );
}
