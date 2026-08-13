/**
 * Сборка точной базы нутриентов из USDA FoodData Central.
 *
 *   node scripts/build-food-db.mjs
 *
 * Ключ API — бесплатный, получить на https://api.data.gov/signup/ и положить
 * в переменную окружения FDC_API_KEY. Без ключа скрипт работает через DEMO_KEY,
 * но там лимит около 30 запросов в час, и полный прогон не пройдёт.
 *
 * Что делает:
 *   1. Берёт курируемый список продуктов из src/data/seed.js;
 *   2. Для каждого ищет запись в наборах Foundation и SR Legacy (лабораторные данные);
 *   3. Достаёт девять нутриентов, нужных для КБЖУ и Nutri-Score;
 *   4. Пишет src/data/generated.js.
 *
 * Данные USDA — общественное достояние (CC0), атрибуция не требуется.
 */

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SEED_FOODS } from '../src/data/seed.js';

/**
 * Проверка правдоподобия найденной записи.
 *
 * Поиск USDA всегда возвращает первый попавшийся результат, даже если он не имеет
 * отношения к запросу: «шаурма» находит ice cream sandwich, «бекон» — вытопленный
 * жир на 898 ккал. Сверяем находку с курируемыми значениями сида и отвергаем всё,
 * что расходится слишком сильно: лучше оставить проверенные данные, чем подставить
 * правдоподобную чушь.
 */
/**
 * Слова, которые ничего не говорят о том, что это за продукт.
 * Совпадение только по ним не считается совпадением.
 */
const NOISE_WORDS = new Set([
  'raw', 'cooked', 'fresh', 'frozen', 'canned', 'dried', 'boiled', 'fried', 'baked',
  'roasted', 'grilled', 'steamed', 'prepared', 'commercially', 'without', 'with',
  'added', 'salt', 'water', 'oil', 'plain', 'regular', 'light', 'whole', 'ready',
  'serve', 'mix', 'type', 'style', 'from', 'and', 'the', 'all', 'meat', 'only',
]);

function significantWords(text) {
  return String(text ?? '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length >= 4 && !NOISE_WORDS.has(word));
}

/**
 * Совпадает ли найденное описание с тем, что мы искали, по смыслу названия.
 *
 * Без этой проверки «Овсянка (сухая)» получила данные овсяных ОТРУБЕЙ:
 * цифры были достаточно близки, чтобы пройти числовую сверку, но это другой
 * продукт — 246 ккал против 380. Числа лгут тише, чем названия.
 */
function nameMatches(seed, description) {
  const wanted = significantWords(seed.name.en);
  if (wanted.length === 0) return true;

  const found = significantWords(description);
  if (found.length === 0) return false;

  return wanted.some((word) =>
    found.some((other) => other === word || other.startsWith(word) || word.startsWith(other)),
  );
}

function isPlausible(seed, found, description = '') {
  const checks = [];

  if (!nameMatches(seed, description)) {
    checks.push(`название «${description}» не про «${seed.name.en}»`);
  }

  const seedKcal = seed.per100g.calories;
  if (seedKcal > 20) {
    const drift = Math.abs(found.calories - seedKcal) / seedKcal;
    if (drift > 0.25) checks.push(`калории ${found.calories} против ${seedKcal} (${Math.round(drift * 100)}%)`);
  } else if (Math.abs(found.calories - seedKcal) > 25) {
    checks.push(`калории ${found.calories} против ${seedKcal}`);
  }

  if (seed.per100g.protein >= 5) {
    const tolerance = Math.max(5, seed.per100g.protein * 0.5);
    if (Math.abs(found.protein - seed.per100g.protein) > tolerance) {
      checks.push(`белок ${found.protein} против ${seed.per100g.protein}`);
    }
  }

  if (seed.per100g.fat >= 5 && Number.isFinite(found.fat)) {
    const tolerance = Math.max(6, seed.per100g.fat * 0.6);
    if (Math.abs(found.fat - seed.per100g.fat) > tolerance) {
      checks.push(`жиры ${found.fat} против ${seed.per100g.fat}`);
    }
  }

  return { ok: checks.length === 0, reasons: checks };
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, '..', 'src', 'data', 'generated.js');

const API_KEY = process.env.FDC_API_KEY || 'DEMO_KEY';
const SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';

/**
 * Идентификаторы нутриентов USDA.
 *
 * У энергии и сахаров по несколько идентификаторов: в наборе SR Legacy это 1008,
 * а в Foundation Foods часто только 2047/2048 (Energy, Atwater factors). Без
 * запасных идентификаторов половина базовых продуктов выглядит как «нет калорий».
 */
const NUTRIENTS = {
  1008: 'calories', // Energy, kcal
  2047: 'calories', // Energy (Atwater General Factors)
  2048: 'calories', // Energy (Atwater Specific Factors)
  1003: 'protein',
  1004: 'fat', // Total lipid
  1258: 'saturatedFat', // Fatty acids, total saturated
  1005: 'carbs', // Carbohydrate, by difference
  1050: 'carbs', // Carbohydrate, by summation
  2000: 'sugars', // Sugars, total including NLEA
  1063: 'sugars', // Sugars, Total NLEA
  1079: 'fibre', // Fiber, total dietary
  1082: 'fibre', // Fiber, soluble — запасной вариант
  1093: 'sodiumMg', // Sodium, Na (мг)
};

/** Ключи, у которых первое найденное значение важнее последующих дублей. */
const FIRST_WINS = new Set(['calories', 'sugars', 'carbs', 'fibre']);

/** Пауза между запросами: лимит USDA — 1000 запросов в час на IP. */
const DELAY_MS = API_KEY === 'DEMO_KEY' ? 2500 : 250;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchFood(query, attempt = 1) {
  const url = new URL(SEARCH_URL);
  url.searchParams.set('api_key', API_KEY);
  url.searchParams.set('query', query);
  url.searchParams.set('dataType', 'Foundation,SR Legacy');
  // Берём несколько результатов, чтобы выбрать самый обобщённый, а не первый попавшийся.
  url.searchParams.set('pageSize', '10');
  // Требуем все слова запроса: иначе «Orange juice, raw» находит «Orange peel, raw».
  url.searchParams.set('requireAllWords', 'true');

  const response = await fetch(url);

  if (response.status === 429 && attempt <= 3) {
    const backoff = 5000 * attempt;
    console.warn(`   лимит запросов, жду ${backoff / 1000} с…`);
    await sleep(backoff);
    return fetchFood(query, attempt + 1);
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return pickMostGeneric(data?.foods ?? []);
}

/**
 * Из нескольких находок выбираем самую обобщённую.
 *
 * Поиск ставит первым не самое общее, а самое «релевантное» по своим меркам:
 * по запросу «Apple, raw» первым пришло «Apples, fuji, with skin, raw» —
 * сорт фудзи слаще обычного яблока, 65 ккал против 52. Человек пишет «яблоко»,
 * а не «яблоко сорта фудзи», поэтому нам нужна усреднённая запись.
 *
 * Обобщённость меряем длиной описания: чем меньше уточнений через запятую,
 * тем более общая запись. «Apples, raw» короче, чем «Apples, fuji, with skin, raw».
 */
function pickMostGeneric(foods) {
  if (foods.length === 0) return null;

  const scored = foods.map((food) => {
    const description = String(food.description ?? '');
    return {
      food,
      // Уточнения через запятую и общая длина — обе метрики говорят об одном.
      parts: description.split(',').length,
      length: description.length,
    };
  });

  scored.sort((a, b) => a.parts - b.parts || a.length - b.length);
  return scored[0].food;
}

/** Из ответа USDA достаём только нужные нутриенты, всё на 100 г. */
function extractNutrients(usdaFood) {
  const result = {};
  for (const nutrient of usdaFood.foodNutrients ?? []) {
    const id = nutrient.nutrientId ?? nutrient.nutrient?.id;
    const key = NUTRIENTS[id];
    if (!key) continue;
    const value = Number(nutrient.value ?? nutrient.amount);
    if (!Number.isFinite(value)) continue;
    // Энергия, сахара и углеводы приходят под несколькими идентификаторами —
    // приоритет у первого попавшегося, дубли не затирают его.
    if (FIRST_WINS.has(key) && Number.isFinite(result[key])) continue;
    result[key] = Math.round(value * 100) / 100;
  }
  return result;
}

async function main() {
  if (API_KEY === 'DEMO_KEY') {
    console.warn('⚠  FDC_API_KEY не задан — работаю через DEMO_KEY с жёстким лимитом.');
    console.warn('   Бесплатный ключ: https://api.data.gov/signup/\n');
  }

  const results = [];
  const failures = [];
  const skipped = [];

  for (const [index, seed] of SEED_FOODS.entries()) {
    const position = `${String(index + 1).padStart(3)}/${SEED_FOODS.length}`;

    // Русские составные блюда в USDA отсутствуют — их значения курируются вручную.
    if (seed.usdaSkip) {
      skipped.push(seed.id);
      console.log(`${position} — ${seed.name.ru} — курируется вручную`);
      continue;
    }

    try {
      const usdaFood = await fetchFood(seed.usdaQuery);

      if (!usdaFood) {
        failures.push({ id: seed.id, reason: 'не найдено в USDA' });
        console.log(`${position} ✗ ${seed.name.ru} — не найдено`);
      } else {
        const per100g = extractNutrients(usdaFood);

        // Без калорий и белка запись бесполезна — оставляем сид-значения.
        if (!Number.isFinite(per100g.calories) || !Number.isFinite(per100g.protein)) {
          failures.push({ id: seed.id, reason: 'неполные нутриенты' });
          console.log(`${position} ✗ ${seed.name.ru} — неполные данные`);
        } else {
          const plausible = isPlausible(seed, per100g, usdaFood.description);
          if (!plausible.ok) {
            failures.push({
              id: seed.id,
              reason: `отвергнуто: «${usdaFood.description}» — ${plausible.reasons.join(', ')}`,
            });
            console.log(`${position} ✗ ${seed.name.ru} — отвергнуто: ${usdaFood.description}`);
          } else {
            results.push({
              id: seed.id,
              fdcId: usdaFood.fdcId,
              usdaDescription: usdaFood.description,
              per100g,
            });
            console.log(`${position} ✓ ${seed.name.ru} → ${usdaFood.description}`);
          }
        }
      }
    } catch (error) {
      failures.push({ id: seed.id, reason: error.message });
      console.log(`${position} ✗ ${seed.name.ru} — ${error.message}`);
    }

    await sleep(DELAY_MS);
  }

  const header = `/**
 * Точные нутриенты из USDA FoodData Central (CC0, public domain).
 *
 * СГЕНЕРИРОВАНО автоматически: npm run build:foods — руками не править.
 * Дата сборки: ${new Date().toISOString()}
 * Найдено: ${results.length} из ${SEED_FOODS.length}
 */

`;

  const body =
    `export const GENERATED_AT = ${JSON.stringify(new Date().toISOString())};\n\n` +
    `export const GENERATED_FOODS = ${JSON.stringify(results, null, 2)};\n`;

  writeFileSync(OUT_PATH, header + body, 'utf8');

  console.log(`\nГотово: ${results.length} продуктов записано в src/data/generated.js`);
  console.log(`Курируется вручную: ${skipped.length}`);
  if (failures.length > 0) {
    console.log(`\nНе принято ${failures.length}:`);
    for (const failure of failures) console.log(`  · ${failure.id} — ${failure.reason}`);
    console.log('Для них остаются проверенные сид-значения из seed.js.');
  }
}

main().catch((error) => {
  console.error('Сборка упала:', error);
  process.exit(1);
});
