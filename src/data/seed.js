/**
 * Каталог продуктов: русские/английские названия, категория и эмодзи.
 *
 * Макросы здесь — стартовые значения по общедоступным справочникам. Точные
 * нутриенты (сахара, насыщенные жиры, клетчатка, натрий) подтягивает
 * `npm run build:foods` из USDA FoodData Central и кладёт в data/generated.js;
 * после этого именно они становятся источником истины, а поле `quality`
 * пересчитывается по Nutri-Score 2023, а не проставляется руками.
 *
 * Английское название используется как поисковый запрос к USDA, поэтому
 * оно должно совпадать с формулировкой справочника, а не быть вольным переводом.
 */

import { CATEGORY, CATEGORY_LABELS } from './categories.js';
import { RAW_EXTRA } from './seed-extra.js';

export { CATEGORY, CATEGORY_LABELS };

/** [id, ru, en, ккал, белки, жиры, углеводы, категория, emoji] на 100 г */
const RAW = [
  // ── Мясо и птица ───────────────────────────────────────────────
  ['chicken_breast', 'Куриная грудка', 'Chicken breast, skinless, raw', 165, 31, 3.6, 0, CATEGORY.MEAT, '🍗'],
  ['chicken_thigh', 'Куриное бедро', 'Chicken thigh, meat only, cooked', 209, 26, 11, 0, CATEGORY.MEAT, '🍗'],
  ['turkey', 'Индейка', 'Turkey breast, meat only, cooked', 189, 29, 7, 0, CATEGORY.MEAT, '🦃'],
  ['beef_lean', 'Говядина постная', 'Beef, lean, cooked', 187, 26, 9, 0, CATEGORY.MEAT, '🥩'],
  ['beef_ground', 'Фарш говяжий', 'Ground beef, cooked', 254, 26, 17, 0, CATEGORY.MEAT, '🥩'],
  ['pork', 'Свинина', 'Pork loin, cooked', 242, 27, 14, 0, CATEGORY.MEAT, '🥩'],
  ['pork_belly', 'Свиная грудинка', 'Pork belly, raw', 518, 9, 53, 0, CATEGORY.MEAT, '🥓'],
  ['bacon', 'Бекон', 'Bacon, cooked', 541, 37, 42, 1.4, CATEGORY.MEAT, '🥓'],
  ['sausage', 'Сосиски', 'Frankfurter, beef', 301, 12, 27, 3, CATEGORY.MEAT, '🌭'],
  ['salami', 'Колбаса варёная', 'Bologna, beef', 257, 13, 22, 2, CATEGORY.MEAT, '🍖'],
  ['lamb', 'Баранина', 'Lamb, cooked', 294, 25, 21, 0, CATEGORY.MEAT, '🍖'],
  ['liver_beef', 'Печень говяжья', 'Beef liver, cooked', 135, 20, 3.6, 4, CATEGORY.MEAT, '🍖'],
  ['duck', 'Утка', 'Duck, meat and skin, cooked', 337, 19, 28, 0, CATEGORY.MEAT, '🦆'],
  ['ham', 'Ветчина', 'Ham, sliced', 145, 21, 6, 1.5, CATEGORY.MEAT, '🍖'],

  // ── Рыба и морепродукты ───────────────────────────────────────
  ['salmon', 'Лосось', 'Salmon, Atlantic, cooked', 208, 20, 13, 0, CATEGORY.FISH, '🐟'],
  ['tuna', 'Тунец', 'Tuna, fresh, cooked', 132, 28, 1.3, 0, CATEGORY.FISH, '🐟'],
  ['tuna_canned', 'Тунец консервированный', 'Tuna, canned in water', 116, 26, 0.8, 0, CATEGORY.FISH, '🥫'],
  ['cod', 'Треска', 'Cod, Atlantic, cooked', 82, 18, 0.7, 0, CATEGORY.FISH, '🐟'],
  ['pollock', 'Минтай', 'Pollock, Alaska, cooked', 72, 16, 0.9, 0, CATEGORY.FISH, '🐟'],
  ['herring', 'Сельдь', 'Herring, Atlantic, cooked', 158, 18, 9, 0, CATEGORY.FISH, '🐟'],
  ['mackerel', 'Скумбрия', 'Mackerel, cooked', 205, 19, 14, 0, CATEGORY.FISH, '🐟'],
  ['shrimp', 'Креветки', 'Shrimp, cooked', 99, 24, 0.3, 0.2, CATEGORY.FISH, '🦐'],
  ['squid', 'Кальмар', 'Squid, cooked', 92, 18, 1.4, 3, CATEGORY.FISH, '🦑'],
  ['crab_sticks', 'Крабовые палочки', 'Surimi', 95, 6, 1, 15, CATEGORY.FISH, '🦀'],
  ['caviar_red', 'Икра красная', 'Fish roe', 250, 24, 17, 4, CATEGORY.FISH, '🐟'],

  // ── Молочное и яйца ───────────────────────────────────────────
  ['egg', 'Яйцо куриное', 'Egg, whole, raw', 155, 13, 11, 1.1, CATEGORY.DAIRY, '🥚'],
  ['egg_white', 'Яичный белок', 'Egg white, raw', 52, 11, 0.2, 0.7, CATEGORY.DAIRY, '🥚'],
  ['milk_25', 'Молоко 2.5%', 'Milk, reduced fat, 2%', 52, 2.9, 2.5, 4.7, CATEGORY.DAIRY, '🥛'],
  ['milk_32', 'Молоко 3.2%', 'Milk, whole, 3.25%', 60, 2.9, 3.2, 4.7, CATEGORY.DAIRY, '🥛'],
  ['kefir_1', 'Кефир 1%', 'Kefir, low fat', 40, 3, 1, 4, CATEGORY.DAIRY, '🥛'],
  ['cottage_5', 'Творог 5%', 'Cottage cheese, low fat', 121, 17, 5, 3, CATEGORY.DAIRY, '🧀'],
  ['cottage_9', 'Творог 9%', 'Cottage cheese, creamed', 159, 16, 9, 3, CATEGORY.DAIRY, '🧀'],
  ['greek_yogurt', 'Греческий йогурт', 'Yogurt, Greek, plain, nonfat', 59, 10, 0.4, 3.6, CATEGORY.DAIRY, '🥛'],
  ['yogurt_fruit', 'Йогурт фруктовый', 'Yogurt, fruit, low fat', 105, 4, 2.5, 16, CATEGORY.DAIRY, '🥛'],
  ['cheese_russian', 'Сыр российский', 'Cheese, cheddar', 364, 23, 30, 0.3, CATEGORY.DAIRY, '🧀'],
  ['mozzarella', 'Моцарелла', 'Cheese, mozzarella, whole milk', 280, 22, 22, 2.2, CATEGORY.DAIRY, '🧀'],
  ['feta', 'Фета', 'Cheese, feta', 264, 14, 21, 4, CATEGORY.DAIRY, '🧀'],
  ['butter', 'Сливочное масло', 'Butter, salted', 717, 0.9, 81, 0.1, CATEGORY.DAIRY, '🧈'],
  ['sour_cream_20', 'Сметана 20%', 'Sour cream', 206, 2.8, 20, 3.2, CATEGORY.DAIRY, '🥛'],
  ['cream_cheese', 'Творожный сыр', 'Cream cheese', 342, 6, 34, 4, CATEGORY.DAIRY, '🧀'],

  // ── Крупы, хлеб, макароны ─────────────────────────────────────
  ['oatmeal_dry', 'Овсянка (сухая)', 'Oats, raw', 366, 12, 6, 62, CATEGORY.GRAIN, '🥣'],
  ['oatmeal_cooked', 'Овсянка на воде', 'Oatmeal, cooked with water', 88, 3, 1.7, 15, CATEGORY.GRAIN, '🥣'],
  ['buckwheat_cooked', 'Гречка отварная', 'Buckwheat groats, cooked', 110, 4.2, 1.1, 21, CATEGORY.GRAIN, '🍚'],
  ['rice_white_cooked', 'Рис белый отварной', 'Rice, white, cooked', 130, 2.7, 0.3, 28, CATEGORY.GRAIN, '🍚'],
  ['rice_brown_cooked', 'Рис бурый отварной', 'Rice, brown, cooked', 123, 2.7, 1, 26, CATEGORY.GRAIN, '🍚'],
  ['quinoa_cooked', 'Киноа отварная', 'Quinoa, cooked', 120, 4.4, 1.9, 21, CATEGORY.GRAIN, '🍚'],
  ['pasta_cooked', 'Макароны отварные', 'Pasta, cooked', 131, 5, 1.1, 25, CATEGORY.GRAIN, '🍝'],
  ['pasta_durum', 'Паста из твёрдых сортов', 'Spaghetti, whole wheat, cooked', 158, 5.8, 0.9, 31, CATEGORY.GRAIN, '🍝'],
  ['bread_white', 'Хлеб белый', 'Bread, white, commercially prepared', 265, 9, 3.2, 49, CATEGORY.GRAIN, '🍞'],
  ['bread_rye', 'Хлеб ржаной', 'Bread, rye', 208, 7, 1.2, 42, CATEGORY.GRAIN, '🍞'],
  ['bread_whole', 'Хлеб цельнозерновой', 'Bread, whole wheat', 247, 13, 3.4, 41, CATEGORY.GRAIN, '🍞'],
  ['potato_boiled', 'Картофель отварной', 'Potato, boiled, without skin', 87, 2, 0.1, 20, CATEGORY.GRAIN, '🥔'],
  ['potato_fried', 'Картофель жареный', 'Potato, fried', 192, 2.8, 9.5, 23, CATEGORY.GRAIN, '🥔'],
  ['lentils_cooked', 'Чечевица отварная', 'Lentils, cooked', 116, 9, 0.4, 20, CATEGORY.GRAIN, '🍲'],
  ['chickpeas_cooked', 'Нут отварной', 'Chickpeas, cooked', 164, 9, 2.6, 27, CATEGORY.GRAIN, '🍲'],
  ['beans_canned', 'Фасоль консервированная', 'Beans, kidney, canned', 91, 6, 0.5, 15, CATEGORY.GRAIN, '🥫'],
  ['couscous_cooked', 'Кускус отварной', 'Couscous, cooked', 112, 3.8, 0.2, 23, CATEGORY.GRAIN, '🍚'],
  ['granola', 'Гранола', 'Granola, homemade', 471, 10, 20, 61, CATEGORY.GRAIN, '🥣'],
  ['cornflakes', 'Кукурузные хлопья', 'Cereals ready-to-eat, corn flakes', 357, 7, 0.9, 84, CATEGORY.GRAIN, '🥣'],

  // ── Овощи ─────────────────────────────────────────────────────
  ['cucumber', 'Огурец', 'Cucumber, with peel, raw', 15, 0.7, 0.1, 3.6, CATEGORY.VEG, '🥒'],
  ['tomato', 'Помидор', 'Tomatoes, red, raw', 18, 0.9, 0.2, 3.9, CATEGORY.VEG, '🍅'],
  ['lettuce', 'Салат листовой', 'Lettuce, green leaf, raw', 15, 1.4, 0.2, 2.9, CATEGORY.VEG, '🥬'],
  ['cabbage', 'Капуста белокочанная', 'Cabbage, raw', 25, 1.3, 0.1, 6, CATEGORY.VEG, '🥬'],
  ['broccoli', 'Брокколи', 'Broccoli, raw', 34, 2.8, 0.4, 7, CATEGORY.VEG, '🥦'],
  ['carrot', 'Морковь', 'Carrots, raw', 41, 0.9, 0.2, 10, CATEGORY.VEG, '🥕'],
  ['bell_pepper', 'Перец болгарский', 'Peppers, sweet, red, raw', 27, 1, 0.3, 6, CATEGORY.VEG, '🫑'],
  ['onion', 'Лук репчатый', 'Onions, raw', 40, 1.1, 0.1, 9, CATEGORY.VEG, '🧅'],
  ['zucchini', 'Кабачок', 'Squash, zucchini, raw', 17, 1.2, 0.3, 3.1, CATEGORY.VEG, '🥒'],
  ['eggplant', 'Баклажан', 'Eggplant, raw', 25, 1, 0.2, 6, CATEGORY.VEG, '🍆'],
  ['mushrooms', 'Шампиньоны', 'Mushrooms, white, raw', 22, 3.1, 0.3, 3.3, CATEGORY.VEG, '🍄'],
  ['corn_canned', 'Кукуруза консервированная', 'Corn, sweet, canned', 119, 4, 1.4, 23, CATEGORY.VEG, '🌽'],
  ['peas_green', 'Горошек зелёный', 'Peas, green, raw', 81, 5, 0.4, 14, CATEGORY.VEG, '🫛'],
  ['beet_boiled', 'Свёкла отварная', 'Beets, cooked', 44, 1.7, 0.2, 10, CATEGORY.VEG, '🥗'],
  ['spinach', 'Шпинат', 'Spinach, raw', 23, 2.9, 0.4, 3.6, CATEGORY.VEG, '🥬'],
  ['avocado', 'Авокадо', 'Avocados, raw', 160, 2, 15, 9, CATEGORY.VEG, '🥑'],

  // ── Фрукты и ягоды ────────────────────────────────────────────
  ['apple', 'Яблоко', 'Apples, raw, with skin', 52, 0.3, 0.2, 14, CATEGORY.FRUIT, '🍎'],
  ['banana', 'Банан', 'Bananas, raw', 89, 1.1, 0.3, 23, CATEGORY.FRUIT, '🍌'],
  ['orange', 'Апельсин', 'Oranges, raw', 47, 0.9, 0.1, 12, CATEGORY.FRUIT, '🍊'],
  ['mandarin', 'Мандарин', 'Tangerines, raw', 53, 0.8, 0.3, 13, CATEGORY.FRUIT, '🍊'],
  ['pear', 'Груша', 'Pears, raw', 57, 0.4, 0.1, 15, CATEGORY.FRUIT, '🍐'],
  ['grapes', 'Виноград', 'Grapes, red or green, raw', 69, 0.7, 0.2, 18, CATEGORY.FRUIT, '🍇'],
  ['strawberry', 'Клубника', 'Strawberries, raw', 32, 0.7, 0.3, 8, CATEGORY.FRUIT, '🍓'],
  ['blueberry', 'Черника', 'Blueberries, raw', 57, 0.7, 0.3, 14, CATEGORY.FRUIT, '🫐'],
  ['watermelon', 'Арбуз', 'Watermelon, raw', 30, 0.6, 0.2, 8, CATEGORY.FRUIT, '🍉'],
  ['kiwi', 'Киви', 'Kiwifruit, raw', 61, 1.1, 0.5, 15, CATEGORY.FRUIT, '🥝'],
  ['pineapple', 'Ананас', 'Pineapple, raw', 50, 0.5, 0.1, 13, CATEGORY.FRUIT, '🍍'],
  ['peach', 'Персик', 'Peaches, raw', 39, 0.9, 0.3, 10, CATEGORY.FRUIT, '🍑'],
  ['dates', 'Финики', 'Dates, medjool', 282, 2.5, 0.4, 75, CATEGORY.FRUIT, '🌴'],
  ['raisins', 'Изюм', 'Raisins, seedless', 299, 3.1, 0.5, 79, CATEGORY.FRUIT, '🍇'],

  // ── Орехи и масла ─────────────────────────────────────────────
  ['almonds', 'Миндаль', 'Nuts, almonds', 579, 21, 50, 22, CATEGORY.NUTS, '🌰'],
  ['walnuts', 'Грецкий орех', 'Nuts, walnuts, english', 654, 15, 65, 14, CATEGORY.NUTS, '🌰'],
  ['cashew', 'Кешью', 'Nuts, cashew nuts, raw', 553, 18, 44, 30, CATEGORY.NUTS, '🌰'],
  ['peanuts', 'Арахис', 'Peanuts, all types, raw', 567, 26, 49, 16, CATEGORY.NUTS, '🥜'],
  ['peanut_butter', 'Арахисовая паста', 'Peanut butter, smooth', 588, 25, 50, 20, CATEGORY.NUTS, '🥜'],
  ['olive_oil', 'Оливковое масло', 'Oil, olive, salad or cooking', 884, 0, 100, 0, CATEGORY.NUTS, '🫒'],
  ['sunflower_oil', 'Подсолнечное масло', 'Oil, sunflower', 884, 0, 100, 0, CATEGORY.NUTS, '🫗'],
  ['seeds_sunflower', 'Семечки подсолнуха', 'Seeds, sunflower seed kernels', 584, 21, 51, 20, CATEGORY.NUTS, '🌻'],
  ['mayonnaise', 'Майонез', 'Mayonnaise, regular', 680, 1, 75, 0.6, CATEGORY.NUTS, '🥫'],
  ['ketchup', 'Кетчуп', 'Catsup', 112, 1.2, 0.2, 26, CATEGORY.NUTS, '🍅'],

  // ── Напитки ───────────────────────────────────────────────────
  ['water', 'Вода', 'Water, bottled, generic', 0, 0, 0, 0, CATEGORY.DRINK, '💧'],
  ['coffee_black', 'Кофе чёрный', 'Coffee, brewed', 2, 0.1, 0, 0, CATEGORY.DRINK, '☕'],
  ['coffee_milk', 'Кофе с молоком', 'Coffee, with milk', 42, 2, 1.6, 5, CATEGORY.DRINK, '☕'],
  ['tea', 'Чай без сахара', 'Tea, brewed', 1, 0, 0, 0.2, CATEGORY.DRINK, '🍵'],
  ['juice_orange', 'Сок апельсиновый', 'Orange juice, raw', 45, 0.7, 0.2, 10, CATEGORY.DRINK, '🧃'],
  ['cola', 'Кола', 'Carbonated beverage, cola', 42, 0, 0, 11, CATEGORY.DRINK, '🥤'],
  ['cola_zero', 'Кола зеро', 'Carbonated beverage, cola, sugar-free', 1, 0, 0, 0, CATEGORY.DRINK, '🥤'],
  ['beer', 'Пиво светлое', 'Beer, regular', 43, 0.5, 0, 3.6, CATEGORY.DRINK, '🍺'],
  ['wine_dry', 'Вино сухое', 'Wine, table, red', 68, 0.1, 0, 0.6, CATEGORY.DRINK, '🍷'],
  ['energy_drink', 'Энергетик', 'Energy drink', 45, 0, 0, 11, CATEGORY.DRINK, '🥤'],
  ['protein_shake', 'Протеиновый коктейль', 'Protein supplement, milk based', 68, 12, 1, 3, CATEGORY.DRINK, '🥤'],

  // ── Сладкое ───────────────────────────────────────────────────
  ['sugar', 'Сахар', 'Sugars, granulated', 387, 0, 0, 100, CATEGORY.SWEET, '🍬'],
  ['honey', 'Мёд', 'Honey', 304, 0.3, 0, 82, CATEGORY.SWEET, '🍯'],
  ['chocolate_dark', 'Шоколад тёмный', 'Chocolate, dark, 70-85% cacao', 546, 5, 31, 61, CATEGORY.SWEET, '🍫'],
  ['chocolate_milk', 'Шоколад молочный', 'Candies, milk chocolate', 535, 7.6, 30, 59, CATEGORY.SWEET, '🍫'],
  ['cookies', 'Печенье', 'Cookies, sugar, commercially prepared', 417, 6, 15, 65, CATEGORY.SWEET, '🍪'],
  ['cake', 'Торт', 'Cake, yellow, with frosting', 371, 4, 16, 53, CATEGORY.SWEET, '🍰'],
  ['ice_cream', 'Мороженое', 'Ice cream, vanilla', 207, 3.5, 11, 24, CATEGORY.SWEET, '🍦'],
  ['croissant', 'Круассан', 'Croissants, butter', 406, 8, 21, 46, CATEGORY.SWEET, '🥐'],
  ['donut', 'Пончик', 'Doughnuts, glazed', 452, 5, 25, 51, CATEGORY.SWEET, '🍩'],
  ['jam', 'Варенье', 'Jams and preserves', 278, 0.4, 0.1, 69, CATEGORY.SWEET, '🍓'],
  ['protein_bar', 'Протеиновый батончик', 'Snack bar, protein', 350, 30, 10, 35, CATEGORY.SWEET, '🍫'],

  // ── Фастфуд ───────────────────────────────────────────────────
  ['burger', 'Бургер', 'Hamburger, single patty, plain', 295, 17, 14, 24, CATEGORY.FAST, '🍔'],
  ['cheeseburger', 'Чизбургер', 'Cheeseburger, single patty', 303, 15, 15, 27, CATEGORY.FAST, '🍔'],
  ['fries', 'Картофель фри', 'Potatoes, french fried', 312, 3.4, 15, 41, CATEGORY.FAST, '🍟'],
  ['pizza', 'Пицца', 'Pizza, cheese, regular crust', 266, 11, 10, 33, CATEGORY.FAST, '🍕'],
  ['shawarma', 'Шаурма', 'Gyro sandwich', 220, 12, 12, 16, CATEGORY.FAST, '🌯'],
  ['hot_dog', 'Хот-дог', 'Hot dog, plain', 290, 10, 18, 22, CATEGORY.FAST, '🌭'],
  ['nuggets', 'Наггетсы', 'Chicken nuggets', 296, 15, 19, 16, CATEGORY.FAST, '🍗'],
  ['chips', 'Чипсы', 'Potato chips, salted', 536, 7, 35, 53, CATEGORY.FAST, '🥔'],
  ['sushi_roll', 'Ролл Филадельфия', 'Sushi roll with salmon', 220, 9, 10, 24, CATEGORY.FAST, '🍣'],

  // ── Готовые блюда ─────────────────────────────────────────────
  ['borsch', 'Борщ', 'Beet soup with beef', 49, 2.3, 2.5, 4.5, CATEGORY.DISH, '🍲'],
  ['chicken_soup', 'Куриный суп', 'Chicken noodle soup', 36, 3, 1.2, 3, CATEGORY.DISH, '🍲'],
  ['olivier', 'Оливье', 'Potato salad with mayonnaise', 198, 5.5, 16, 8, CATEGORY.DISH, '🥗'],
  ['greek_salad', 'Греческий салат', 'Greek salad with feta', 102, 3, 8, 5, CATEGORY.DISH, '🥗'],
  ['caesar', 'Салат Цезарь', 'Caesar salad with chicken', 190, 12, 13, 6, CATEGORY.DISH, '🥗'],
  ['pelmeni', 'Пельмени', 'Dumplings, meat filled, cooked', 275, 12, 13, 27, CATEGORY.DISH, '🥟'],
  ['syrniki', 'Сырники', 'Cheese pancakes', 220, 14, 9, 21, CATEGORY.DISH, '🥞'],
  ['omelette', 'Омлет', 'Omelet, plain', 184, 11, 15, 1.5, CATEGORY.DISH, '🍳'],
  ['scrambled_eggs', 'Яичница', 'Eggs, fried', 196, 14, 15, 1, CATEGORY.DISH, '🍳'],
  ['plov', 'Плов', 'Rice pilaf with lamb', 205, 9, 8, 24, CATEGORY.DISH, '🍚'],
  ['cutlet_chicken', 'Котлета куриная', 'Chicken patty, breaded, cooked', 213, 15, 14, 7, CATEGORY.DISH, '🍖'],
  ['pancakes', 'Блины', 'Pancakes, plain', 233, 6, 12, 26, CATEGORY.DISH, '🥞'],
  ['buckwheat_chicken', 'Гречка с курицей', 'Buckwheat with chicken', 137, 11, 3, 17, CATEGORY.DISH, '🍲'],
  ['pasta_bolognese', 'Паста болоньезе', 'Spaghetti with meat sauce', 178, 9, 7, 20, CATEGORY.DISH, '🍝'],
  ['sandwich_ham', 'Бутерброд с ветчиной', 'Ham sandwich on white bread', 250, 12, 11, 26, CATEGORY.DISH, '🥪'],
];

/** Продукты, у которых своя шкала Nutri-Score. */
const RED_MEAT_IDS = new Set([
  'beef_lean', 'beef_ground', 'pork', 'pork_belly', 'lamb', 'salami', 'sausage', 'ham', 'bacon',
  'beef_steak', 'beef_tongue', 'beef_stew_canned', 'shashlik_pork', 'lyulya', 'buzhenina',
  'salami_dry', 'sausage_milk', 'pork_ribs', 'schnitzel', 'otbivnaya', 'pate_liver',
]);

const CHEESE_IDS = new Set([
  'cheese_russian', 'mozzarella', 'feta', 'cottage_5', 'cottage_9', 'cream_cheese',
  'cheese_processed', 'suluguni', 'adygei', 'parmesan', 'gouda', 'brynza', 'ricotta',
  'mascarpone', 'curd_mass',
]);

const FAT_IDS = new Set([
  'olive_oil', 'sunflower_oil', 'butter', 'mayonnaise',
  'coconut_oil', 'ghee', 'cream_33', 'pesto', 'sour_cream_sauce',
]);

/**
 * Доля фруктов, овощей, бобовых и орехов в продукте, %.
 * Это не лабораторное значение, а классификация состава — задаётся вручную,
 * потому что USDA такого поля не содержит.
 */
const FVL_OVERRIDES = {
  corn_canned: 100,
  beans_canned: 100,
  lentils_cooked: 100,
  chickpeas_cooked: 100,
  peas_green: 100,
  potato_boiled: 0, // картофель в Nutri-Score овощем не считается
  potato_fried: 0,
  fries: 0,
  chips: 0,
  juice_orange: 100,
  greek_salad: 70,
  caesar: 40,
  olivier: 30,
  borsch: 60,
  chicken_soup: 30,
  buckwheat_chicken: 10,
  pasta_bolognese: 20,
  pizza: 20,
  shawarma: 25,
  burger: 10,
  cheeseburger: 10,
  almonds: 100,
  walnuts: 100,
  cashew: 100,
  peanuts: 100,
  peanut_butter: 90,
  seeds_sunflower: 100,
  ketchup: 60,
  jam: 40,
  dates: 100,
  raisins: 100,

  // Расширенный каталог
  hummus: 100,
  tofu: 100,
  soy_beans: 100,
  edamame: 100,
  mung_beans: 100,
  peas_cooked: 100,
  olives_green: 100,
  olives_black: 100,
  seaweed: 100,
  squash_caviar: 90,
  pesto: 60,
  tahini: 100,
  almond_butter: 90,
  prunes: 100,
  dried_apricots: 100,
  banana_chips: 100,
  sweet_potato: 0, // как и картофель, в Nutri-Score овощем не считается
  fries_rustic: 0,
  onion_rings: 20,
  hazelnuts: 100, pistachios: 100, brazil_nuts: 100, macadamia: 100,
  pecan: 100, pine_nuts: 100, chia: 100, flax_seeds: 100,
  pumpkin_seeds: 100, sesame: 100, coconut_flakes: 100,
  juice_apple: 100, juice_tomato: 100, compote: 60, mors: 40, smoothie: 90,
  // Готовые блюда: доля овощей в рецептуре
  veg_stew: 90, veg_grilled: 100, pumpkin_soup: 80, shchi: 70, solyanka: 40,
  okroshka: 60, vinegret: 85, caprese: 50, tuna_salad: 50, crab_salad: 25,
  mimosa: 15, shuba: 40, golubtsy: 50, stuffed_pepper: 55, dolma: 45,
  goulash: 25, azu: 30, zharkoe: 40, veg_soup: 80, mushroom_soup: 50,
  pea_soup: 70, kharcho: 30, tom_yum: 40, miso_soup: 30, ukha: 30,
  lasagna: 20, risotto: 15, paella: 25, carbonara: 5, pasta_pesto: 20,
  pasta_chicken: 15, navy_pasta: 10, bowl_chicken: 30, poke_bowl: 35,
  toast_avocado: 45, shakshuka: 60, draniki: 0, potato_casserole: 0,
  granola_yogurt: 20,
};

/**
 * Продукты, которые НЕЛЬЗЯ искать в USDA автоматически.
 *
 * Русских составных блюд в американском справочнике просто нет, но поиск
 * всё равно обязан что-то вернуть — и возвращает мусор: «шаурма» превращается
 * в ice cream sandwich, «оливье» в майонезную заправку, «сырники» в драники.
 * Для этих позиций значения берутся из русских справочников (Скурихин/Тутельян)
 * и рассчитываются по рецептуре, а скрипт их не трогает.
 */
export const USDA_SKIP = new Set([
  // Молочное российского ассортимента
  'kefir_1', 'cottage_5', 'cottage_9', 'cheese_russian', 'ryazhenka', 'prostokvasha',
  'ayran', 'baked_milk', 'curd_mass', 'glazed_curd', 'cheese_processed', 'suluguni',
  'adygei', 'brynza',
  // Мясные изделия и блюда из мяса
  'pork_belly', 'shashlik_pork', 'shashlik_chicken', 'lyulya', 'buzhenina', 'salami_dry',
  'sausage_milk', 'schnitzel', 'otbivnaya', 'beef_stew_canned', 'pate_liver', 'chicken_hearts',
  // Рыбные консервы и заготовки
  'caviar_red', 'caviar_pollock', 'sprats', 'saury_canned', 'fish_battered', 'crab_sticks',
  // Хлеб и овощные заготовки
  'bread_rye', 'squash_caviar', 'sauerkraut', 'pickles', 'mushrooms_wild',
  // Фастфуд местного ассортимента
  'shawarma', 'doner', 'twister', 'khachapuri', 'cheburek', 'belyash', 'samsa', 'pirozhok',
  'sausage_pastry', 'sushi_roll', 'sushi_california', 'nigiri', 'poke_bowl', 'bigmac',
  'chickenburger', 'fries_rustic', 'chicken_strips', 'onion_rings',
  // Напитки
  'kvass', 'compote', 'mors', 'raf', 'matcha', 'coffee_milk', 'energy_drink', 'protein_shake',
  // Сладкое
  'zefir', 'pastila', 'marmalade', 'kozinaki', 'gingerbread', 'napoleon_cake', 'medovik',
  'condensed_boiled', 'candy_bar', 'syrniki_sweet', 'protein_bar',
]);

/**
 * Готовые блюда целиком считаются рецептурными: их состав зависит от кухни
 * и повара, поэтому искать их в американском справочнике бессмысленно.
 * Значения для них берутся из русских справочников.
 */
export function usdaSkipFor(id, category) {
  return category === CATEGORY.DISH || USDA_SKIP.has(id);
}

export function nsCategoryFor(id, category) {
  if (id === 'water') return 'water';
  if (FAT_IDS.has(id)) return 'fat';
  if (CHEESE_IDS.has(id)) return 'cheese';
  if (RED_MEAT_IDS.has(id)) return 'red_meat';
  if (category === CATEGORY.DRINK) return 'beverage';
  return 'general';
}

export function fvlFor(id, category) {
  if (id in FVL_OVERRIDES) return FVL_OVERRIDES[id];
  if (category === CATEGORY.VEG || category === CATEGORY.FRUIT) return 100;
  return 0;
}

/** Оба пласта каталога: стартовый набор и расширение. */
const ALL_RAW = [...RAW, ...RAW_EXTRA];

export const SEED_FOODS = ALL_RAW.map(([id, ru, en, calories, protein, fat, carbs, category, emoji]) => ({
  id,
  name: { ru, en },
  /** Запрос к USDA FoodData Central при генерации точных нутриентов. */
  usdaQuery: en,
  per100g: { calories, protein, fat, carbs },
  category,
  nsCategory: nsCategoryFor(id, category),
  fvlPercent: fvlFor(id, category),
  emoji,
  usdaSkip: usdaSkipFor(id, category),
  source: 'seed',
}));

/** Ловим дубли id на старте: два продукта с одним id молча затирают друг друга. */
const duplicateIds = SEED_FOODS.map((f) => f.id).filter((id, i, all) => all.indexOf(id) !== i);
if (duplicateIds.length > 0) {
  throw new Error(`Дубли id в каталоге продуктов: ${[...new Set(duplicateIds)].join(', ')}`);
}
