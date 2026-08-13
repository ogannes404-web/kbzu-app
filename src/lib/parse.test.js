import { describe, it, expect } from 'vitest';
import { parseMeal, parseAmount, matchFood, stem, fuzzyKey, editDistance } from './parse.js';
import { resolveGrams, findUnit, defaultPortion, unitWeight } from './portions.js';
import { getFood } from './foods.js';

const firstItem = (text) => parseMeal(text).items[0];
const gramsOf = (text) => firstItem(text)?.grams;
const nameOf = (text) => firstItem(text)?.name;

describe('stem', () => {
  it('сводит падежные формы к одной основе', () => {
    expect(stem('борща')).toBe(stem('борщ'));
    expect(stem('яблока')).toBe(stem('яблоко'));
    expect(stem('курицей')).toBe(stem('курица'));
  });

  it('короткие слова не режет', () => {
    expect(stem('рис')).toBe('рис');
    expect(stem('чай')).toBe('чай');
  });

  it('не оставляет огрызки короче трёх букв', () => {
    for (const word of ['мясо', 'вода', 'воды', 'яйца', 'сыра', 'борщом']) {
      expect(stem(word).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('сводит короткие слова с окончаниями: «воды» и «вода» — одно и то же', () => {
    expect(stem('воды')).toBe(stem('вода'));
    expect(stem('сыра')).toBe(stem('сыр'));
  });
});

describe('явно указанные граммы', () => {
  it('«150 г курицы» берёт ровно 150', () => {
    expect(gramsOf('150 г курицы')).toBe(150);
  });

  it('слитное написание «300г риса»', () => {
    expect(gramsOf('300г риса')).toBe(300);
  });

  it('килограммы переводятся в граммы', () => {
    expect(gramsOf('0,5 кг картошки')).toBe(500);
  });

  it('миллилитры для напитков', () => {
    expect(gramsOf('500 мл воды')).toBe(500);
  });

  it('дробное число с запятой', () => {
    expect(gramsOf('1,5 кг яблок')).toBe(1500);
  });
});

describe('количество не указано вовсе', () => {
  it('«яблоко» → порция по умолчанию', () => {
    expect(gramsOf('яблоко')).toBe(defaultPortion(getFood('apple')));
    expect(gramsOf('яблоко')).toBe(180);
  });

  it('«съел борщ» → тарелка супа', () => {
    expect(gramsOf('съел борщ')).toBe(300);
  });

  it('«выпил кофе» → чашка', () => {
    expect(gramsOf('выпил кофе')).toBe(200);
  });

  it('слова-связки не мешают разбору', () => {
    expect(nameOf('сегодня утром я съел овсянку')).toBe(getFood('oatmeal_cooked').name.ru);
  });
});

describe('бытовые единицы', () => {
  it('«2 куска хлеба» → 60 г', () => {
    expect(gramsOf('2 куска хлеба')).toBe(60);
  });

  it('«тарелка борща» → 300 г', () => {
    expect(gramsOf('тарелка борща')).toBe(300);
  });

  it('«стакан молока» → 250 г', () => {
    expect(gramsOf('стакан молока')).toBe(250);
  });

  it('«ложка меда» → 20 г', () => {
    expect(gramsOf('ложка меда')).toBe(20);
  });

  it('«горсть орехов» → 30 г', () => {
    expect(gramsOf('горсть орехов')).toBe(30);
  });

  it('«3 куска пиццы» → 360 г', () => {
    expect(gramsOf('3 куска пиццы')).toBe(360);
  });
});

describe('штуки', () => {
  it('«1 штука» для яйца → 55 г', () => {
    expect(gramsOf('1 штука яйцо')).toBe(55);
  });

  it('«2 яйца» без единицы считается штуками', () => {
    expect(gramsOf('2 яйца')).toBe(110);
  });

  it('«3 банана» → 360 г', () => {
    expect(gramsOf('3 банана')).toBe(360);
  });

  it('числительное словом: «два яблока»', () => {
    expect(gramsOf('два яблока')).toBe(360);
  });

  it('«штука» для продукта без штучной меры не ломается', () => {
    const grams = gramsOf('1 штука борща');
    expect(Number.isFinite(grams)).toBe(true);
    expect(grams).toBeGreaterThan(0);
  });
});

describe('нечёткие количества', () => {
  it('«полтарелки борща» → половина тарелки', () => {
    expect(gramsOf('полтарелки борща')).toBe(150);
  });

  it('«пол тарелки супа» раздельно', () => {
    expect(gramsOf('пол тарелки супа')).toBe(150);
  });

  it('«половина яблока» → 90 г', () => {
    expect(gramsOf('половина яблока')).toBe(90);
  });

  it('«1/2 тарелки борща» дробью', () => {
    expect(gramsOf('1/2 тарелки борща')).toBe(150);
  });

  it('«четверть пиццы» → 60 г от куска', () => {
    expect(gramsOf('четверть куска пиццы')).toBe(30);
  });

  it('«немного риса» → половина порции', () => {
    expect(gramsOf('немного риса')).toBe(100);
  });

  it('«много макарон» → полторы порции', () => {
    expect(gramsOf('много макарон')).toBe(375);
  });

  it('«двойная порция пасты» → две порции', () => {
    expect(gramsOf('двойная порция пасты')).toBe(500);
  });

  it('«полстакана молока» → 125 г', () => {
    expect(gramsOf('полстакана молока')).toBe(125);
  });

  it('«полтора банана» не путается с «пол»', () => {
    expect(gramsOf('полтора банана')).toBe(180);
  });
});

describe('несколько блюд в одной фразе', () => {
  it('перечисление через запятую и союз', () => {
    const result = parseMeal('съел полтарелки борща, 2 куска хлеба и яблоко');
    expect(result.items).toHaveLength(3);
    expect(result.items.map((i) => i.grams)).toEqual([150, 60, 180]);
    expect(result.unmatched).toEqual([]);
  });

  it('итог суммирует все позиции', () => {
    const result = parseMeal('2 яйца и стакан молока');
    const manual = result.items.reduce((sum, i) => sum + i.calories, 0);
    expect(result.total.calories).toBe(manual);
    expect(result.total.calories).toBeGreaterThan(0);
  });

  it('составное блюдо не разваливается на части', () => {
    const result = parseMeal('гречка с курицей');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].foodId).toBe('buckwheat_chicken');
  });

  it('перечисление через плюс', () => {
    expect(parseMeal('кофе + круассан').items).toHaveLength(2);
  });

  it('перенос строки как разделитель', () => {
    expect(parseMeal('овсянка\nбанан\nкофе').items).toHaveLength(3);
  });
});

/**
 * Три ошибки, найденные пользователем при живой проверке.
 * Каждая приводила к тому, что в дневник попадала не та еда.
 */
describe('замечания с живой проверки', () => {
  it('«куриные ножки» не подменяются куриной грудкой', () => {
    const item = firstItem('куриные ножки');
    expect(item.foodId).not.toBe('chicken_breast');
    expect(item.foodId).toBe('chicken_thigh');
  });

  it('у ножек жирность тёмного мяса, а не постной грудки', () => {
    const legs = firstItem('куриные ножки');
    const breast = firstItem('куриная грудка');
    // На одинаковой порции ножки должны быть заметно жирнее.
    expect(legs.fat / legs.grams).toBeGreaterThan((breast.fat / breast.grams) * 2);
  });

  it('название остаётся тем, что написал человек', () => {
    expect(firstItem('куриные ножки').name).toBe('Куриные ножки');
    expect(firstItem('крылышки').name).toBe('Крылышки');
  });

  it('рядом сохраняется продукт, по которому считали', () => {
    expect(firstItem('куриные ножки').catalogName).toBe('Куриное бедро');
  });

  it('падежная форма показывается в именительном, а не в родительном', () => {
    expect(firstItem('полтарелки борща').name).toBe('Борщ');
    // Именно «Хлеб», а не «Хлеб белый»: человек написал просто «хлеба»,
    // и уточнять за него сорт незачем. Какой продукт взят для расчёта,
    // видно подписью «по данным: хлеб белый».
    expect(firstItem('2 куска хлеба').name).toBe('Хлеб');
    expect(firstItem('2 куска хлеба').catalogName).toBe('Хлеб белый');
  });

  it('один наггетс — это одна штука, а не порция', () => {
    expect(gramsOf('наггетс')).toBe(18);
  });

  it('наггетсы во множественном — по-прежнему порция', () => {
    expect(gramsOf('наггетсы')).toBe(110);
  });

  it('правило штучности не ломает блюда и крупы', () => {
    expect(gramsOf('гречка с курицей')).toBe(300);
    expect(gramsOf('много макарон')).toBe(375);
    expect(gramsOf('пельмени')).toBe(250);
  });

  it('одно яйцо — 55 г, два яйца — 110 г', () => {
    expect(gramsOf('яйцо')).toBe(55);
    expect(gramsOf('два яйца')).toBe(110);
  });

  it('вся фраза целиком разбирается без ложных пропусков', () => {
    const result = parseMeal('2 куриные ножки и наггетс');
    expect(result.items).toHaveLength(2);
    expect(result.unmatched).toEqual([]);
    expect(result.items[0].name).toBe('Куриные ножки');
    // Две ножки — это 2 × 90 г съедобной части. Раньше здесь было 300 г:
    // за штуку бралась порция мяса из категории, и «две ножки» превращались
    // в две полноценные порции — вдвое больше съеденного.
    expect(result.items[0].grams).toBe(180);
    expect(result.items[1].grams).toBe(18);
  });

  it('штучное мясо считается по весу куска, а не по порции', () => {
    expect(gramsOf('куриная ножка')).toBe(90);
    expect(gramsOf('2 куриные ножки')).toBe(180);
    expect(gramsOf('3 котлеты')).toBe(270);
  });
});

describe('опечатки', () => {
  const nameOf = (text) => parseMeal(text).items[0]?.name ?? null;

  it('удвоенные и пропущенные согласные', () => {
    expect(nameOf('нагетс')).toBe('Наггетсы');
    expect(nameOf('наггет')).toBe('Наггетсы');
    expect(nameOf('нагитс')).toBe('Наггетсы');
  });

  it('путаница безударных гласных', () => {
    expect(nameOf('малако')).toBe('Молоко 2.5%');
    expect(nameOf('сасиски')).toBe('Сосиски');
    expect(nameOf('смитана')).toBe('Сметана 20%');
    expect(nameOf('кефер')).toBe('Кефир 1%');
    expect(nameOf('агурец')).toBe('Огурец');
  });

  it('пропущенные и лишние буквы', () => {
    expect(nameOf('ябоко')).toBe('Яблоко');
    expect(nameOf('помидр')).toBe('Помидор');
    expect(nameOf('апельсн')).toBe('Апельсин');
    expect(nameOf('борш')).toBe('Борщ');
    expect(nameOf('овсянака')).toBe('Овсянка на воде');
  });

  /**
   * Два случая, на которых метод сначала ошибался. Оба — пропущенные буквы:
   * запрос целиком укладывается в верное слово, но до неверного правок меньше.
   *   «пемени» → печенье вместо пельменей (буквы «м» в печенье нет вовсе)
   *   «банн»   → манная каша вместо банана (первой буквы в манной нет)
   * Признак вложенности решает оба; без него они возвращаются.
   */
  it('пропущенные буквы важнее простой близости', () => {
    expect(nameOf('пемени')).toBe('Пельмени');
    expect(nameOf('банн')).toBe('Банан');
  });

  it('исправленные позиции помечаются флагом', () => {
    expect(parseMeal('нагетс').items[0].corrected).toBe(true);
    expect(parseMeal('наггетсы').items[0].corrected).toBe(false);
  });

  it('уверенность у исправленных ниже, чем у точных', () => {
    const exact = parseMeal('наггетсы').items[0].confidence;
    const fuzzy = parseMeal('нагитс').items[0].confidence;
    expect(fuzzy).toBeLessThan(exact);
  });

  /**
   * Короткие слова не исправляем: «сыр» и «суп» отличаются одной буквой,
   * и поблажка превратила бы одно в другое.
   */
  it('короткие слова не подменяются похожими', () => {
    expect(nameOf('сыр')).toBe('Сыр');
    expect(nameOf('суп')).toBe('Суп');
    expect(nameOf('рис')).toBe('Рис');
    expect(nameOf('лук')).toBe('Лук');
  });

  it('точное совпадение не подменяется исправлением', () => {
    expect(nameOf('гречка')).toContain('Гречка');
    expect(parseMeal('гречка').items[0].corrected).toBe(false);
  });

  it('полная белиберда не превращается в еду', () => {
    expect(parseMeal('ыфваплдж').items).toHaveLength(0);
    expect(parseMeal('кщшгнеор').items).toHaveLength(0);
  });
});

describe('fuzzyKey', () => {
  it('схлопывает удвоенные согласные', () => {
    expect(fuzzyKey('наггетс')).toBe(fuzzyKey('нагетс'));
  });

  it('сводит путаницу безударных гласных', () => {
    // «о» и «а» сводятся к «а», «е» и «ы» — к «и».
    expect(fuzzyKey('молоко')).toBe(fuzzyKey('малако'));
    expect(fuzzyKey('кефир')).toBe(fuzzyKey('кефер'));
    expect(fuzzyKey('огурец')).toBe(fuzzyKey('агурец'));
  });

  it('убирает мягкий знак', () => {
    expect(fuzzyKey('пельмени')).toBe(fuzzyKey('пелмени'));
  });
});

describe('editDistance', () => {
  it('считает число правок', () => {
    expect(editDistance('кот', 'кот')).toBe(0);
    expect(editDistance('кот', 'код')).toBe(1);
    expect(editDistance('кот', 'крот')).toBe(1);
    expect(editDistance('', 'кот')).toBe(3);
  });

  it('прерывается при превышении предела', () => {
    expect(editDistance('абвгде', 'ёжзийк', 2)).toBeGreaterThan(2);
  });
});

describe('непонятые слова внутри разобранной фразы', () => {
  it('главное блюдо не пропадает молча: «фалафель в лаваше» сообщает про фалафель', () => {
    const result = parseMeal('фалафель в лаваше с соусом тахини');
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.unmatched.join(' ')).toContain('фалафель');
  });

  it('полностью понятная фраза не даёт ложных срабатываний', () => {
    for (const phrase of [
      'полтарелки борща, 2 куска хлеба и яблоко',
      'гречка с курицей',
      '150 г курицы',
      'овсянка и банан',
      'три яйца, помидор, полстакана молока',
    ]) {
      expect(parseMeal(phrase).unmatched).toEqual([]);
    }
  });

  it('слова-связки и короткие слова не считаются непонятыми', () => {
    expect(parseMeal('съел на обед борщ').unmatched).toEqual([]);
  });
});

describe('нераспознанное не выдумывается', () => {
  it('незнакомое блюдо уходит в unmatched', () => {
    const result = parseMeal('тыквенный крем-суп с трюфельным маслом');
    expect(result.items.every((i) => i.confidence > 0)).toBe(true);
    if (result.items.length === 0) expect(result.unmatched.length).toBeGreaterThan(0);
  });

  it('полная белиберда ничего не добавляет в дневник', () => {
    const result = parseMeal('ыфваып лорпд жэхъ');
    expect(result.items).toHaveLength(0);
    expect(result.unmatched.length).toBeGreaterThan(0);
    expect(result.total.calories).toBe(0);
  });

  it('пустой ввод не роняет разбор', () => {
    for (const input of ['', '   ', null, undefined]) {
      const result = parseMeal(input);
      expect(result.items).toEqual([]);
      expect(result.total.calories).toBe(0);
    }
  });

  it('только слова-связки ничего не дают', () => {
    expect(parseMeal('сегодня я поел').items).toHaveLength(0);
  });
});

describe('пометки для интерфейса', () => {
  it('явное количество помечается флагом', () => {
    expect(firstItem('150 г курицы').explicitAmount).toBe(true);
    expect(firstItem('2 куска хлеба').explicitAmount).toBe(true);
  });

  it('порция по умолчанию помечается как неявная', () => {
    expect(firstItem('яблоко').explicitAmount).toBe(false);
    expect(firstItem('съел борщ').explicitAmount).toBe(false);
  });

  it('количество словом тоже считается явным', () => {
    expect(firstItem('немного творога').explicitAmount).toBe(true);
    expect(firstItem('двойная порция пасты').explicitAmount).toBe(true);
    expect(firstItem('полтарелки борща').explicitAmount).toBe(true);
  });

  it('уверенность синонима выше, чем нечёткого совпадения', () => {
    expect(firstItem('картошка').confidence).toBeGreaterThanOrEqual(0.9);
  });

  it('у позиции есть посчитанные КБЖУ', () => {
    const item = firstItem('150 г курицы');
    expect(item.calories).toBeGreaterThan(0);
    expect(item.protein).toBeGreaterThan(0);
    expect(Number.isFinite(item.fat)).toBe(true);
    expect(Number.isFinite(item.carbs)).toBe(true);
  });
});

describe('граничные случаи количества', () => {
  it('ноль граммов зажимается в минимум', () => {
    expect(gramsOf('0 г риса')).toBe(1);
  });

  it('абсурдно много зажимается в максимум', () => {
    expect(gramsOf('100 кг риса')).toBe(5000);
  });

  it('отрицательное количество не проходит как отрицательное', () => {
    const grams = gramsOf('-200 г риса');
    expect(grams).toBeGreaterThan(0);
  });

  it('очень длинный ввод не вешает разбор', () => {
    const long = Array.from({ length: 200 }, () => 'яблоко').join(', ');
    const result = parseMeal(long);
    expect(result.items).toHaveLength(200);
    expect(Number.isFinite(result.total.calories)).toBe(true);
  });
});

describe('parseAmount отдельно', () => {
  it('разделяет количество и название', () => {
    const { amount, rest } = parseAmount(['2', 'куска', 'хлеба']);
    expect(amount.value).toBe(2);
    expect(amount.unit).toBe(findUnit('куска'));
    expect(rest).toEqual(['хлеба']);
  });

  it('без количества оставляет null', () => {
    const { amount, rest } = parseAmount(['яблоко']);
    expect(amount.value).toBe(null);
    expect(amount.unit).toBe(null);
    expect(rest).toEqual(['яблоко']);
  });

  it('множитель отделяется от единицы', () => {
    const { amount } = parseAmount(['полтарелки']);
    expect(amount.multiplier).toBe(0.5);
    expect(amount.unit?.id).toBe('plate');
  });
});

describe('коллизии названий в большом каталоге', () => {
  it('«паста» — это макароны, а не пастила', () => {
    expect(firstItem('паста').foodId).toBe('pasta_cooked');
    expect(firstItem('двойная порция пасты').foodId).toBe('pasta_cooked');
  });

  it('«макароны» — это макароны, а не печенье макарон', () => {
    expect(firstItem('макароны').foodId).toBe('pasta_cooked');
    expect(firstItem('много макарон').foodId).toBe('pasta_cooked');
  });

  it('но сами пастила и макарон по-прежнему находятся', () => {
    expect(firstItem('пастила').foodId).toBe('pastila');
    expect(firstItem('макарон пирожное').foodId).toBe('macaron');
  });

  it('составное блюдо побеждает синоним, объясняя больше слов', () => {
    expect(firstItem('гречка с курицей').foodId).toBe('buckwheat_chicken');
    expect(firstItem('паста карбонара').foodId).toBe('carbonara');
    expect(firstItem('куриная грудка').foodId).toBe('chicken_breast');
  });

  it('короткое слово не цепляет длинное', () => {
    expect(firstItem('сок').foodId).toBe('juice_orange');
    expect(firstItem('сыр').foodId).toBe('cheese_russian');
  });
});

describe('matchFood отдельно', () => {
  it('находит по синониму', () => {
    expect(matchFood(['картошка']).food.id).toBe('potato_boiled');
    expect(matchFood(['греча']).food.id).toBe('buckwheat_cooked');
  });

  it('находит по названию из каталога', () => {
    expect(matchFood(['брокколи']).food.id).toBe('broccoli');
  });

  it('на мусоре возвращает null, а не случайный продукт', () => {
    expect(matchFood(['ыфваып'])).toBe(null);
    expect(matchFood([])).toBe(null);
  });
});

describe('resolveGrams отдельно', () => {
  const apple = getFood('apple');

  it('явные граммы важнее всего', () => {
    expect(resolveGrams(apple, { value: 250, unit: findUnit('г'), multiplier: 1 })).toBe(250);
  });

  it('множитель применяется последним', () => {
    expect(resolveGrams(apple, { value: 2, unit: findUnit('шт'), multiplier: 0.5 })).toBe(180);
  });

  it('без количества берётся порция по умолчанию', () => {
    expect(resolveGrams(apple, {})).toBe(defaultPortion(apple));
  });

  it('неизвестный продукт не роняет расчёт', () => {
    expect(resolveGrams(null, { value: 2, unit: findUnit('шт'), multiplier: 1 })).toBeGreaterThan(0);
  });

  it('вес единицы всегда положительный', () => {
    for (const key of ['piece', 'slice', 'plate', 'glass', 'portion', 'pack']) {
      expect(unitWeight(apple, key)).toBeGreaterThan(0);
    }
  });
});
