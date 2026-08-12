import { describe, it, expect } from 'vitest';
import {
  validateNumber,
  validateWeight,
  validateHeight,
  validateGrams,
  validateCalories,
  validateMacroGrams,
  validateAge,
  validateFoodName,
  validateBirthDate,
  validateTargetDate,
  validateTargetWeight,
  validateProfile,
} from './validate.js';
import { SEX, ACTIVITY } from './calc.js';

const TODAY = new Date(2026, 7, 11);

describe('validateNumber', () => {
  const rules = { min: 1, max: 100 };

  it('принимает валидные значения', () => {
    expect(validateNumber('50', rules)).toMatchObject({ ok: true, value: 50 });
    expect(validateNumber(1, rules)).toMatchObject({ ok: true, value: 1 });
    expect(validateNumber(100, rules)).toMatchObject({ ok: true, value: 100 });
  });

  it('принимает запятую как десятичный разделитель', () => {
    expect(validateNumber('2,5', rules)).toMatchObject({ ok: true, value: 2.5 });
  });

  it('отклоняет пустое', () => {
    expect(validateNumber('', rules)).toMatchObject({ ok: false, error: 'err.required' });
    expect(validateNumber('   ', rules)).toMatchObject({ ok: false, error: 'err.required' });
    expect(validateNumber(null, rules)).toMatchObject({ ok: false, error: 'err.required' });
    expect(validateNumber(undefined, rules)).toMatchObject({ ok: false, error: 'err.required' });
  });

  it('отклоняет не-числа', () => {
    expect(validateNumber('абв', rules).ok).toBe(false);
    expect(validateNumber('12кг', rules).ok).toBe(false);
    expect(validateNumber('1e5', rules).ok).toBe(false);
    expect(validateNumber('.', rules).ok).toBe(false);
    expect(validateNumber('-', rules).ok).toBe(false);
    expect(validateNumber(NaN, rules).ok).toBe(false);
    expect(validateNumber(Infinity, rules).ok).toBe(false);
  });

  it('отклоняет выход за границы', () => {
    expect(validateNumber('0', rules)).toMatchObject({ ok: false, error: 'err.tooSmall' });
    expect(validateNumber('-10', rules)).toMatchObject({ ok: false, error: 'err.tooSmall' });
    expect(validateNumber('101', rules)).toMatchObject({ ok: false, error: 'err.tooBig' });
    expect(validateNumber('999999999', rules)).toMatchObject({ ok: false, error: 'err.tooBig' });
  });

  it('режим integer отклоняет дробные', () => {
    expect(validateNumber('2.5', { ...rules, integer: true })).toMatchObject({
      ok: false,
      error: 'err.integerOnly',
    });
    expect(validateNumber('2', { ...rules, integer: true }).ok).toBe(true);
  });
});

describe('поля профиля', () => {
  it('вес: 30..300 кг', () => {
    expect(validateWeight(90).ok).toBe(true);
    expect(validateWeight(30).ok).toBe(true);
    expect(validateWeight(300).ok).toBe(true);
    expect(validateWeight(0).ok).toBe(false);
    expect(validateWeight(-90).ok).toBe(false);
    expect(validateWeight(301).ok).toBe(false);
    expect(validateWeight(1e9).ok).toBe(false);
    expect(validateWeight('').ok).toBe(false);
  });

  it('рост: целые 100..250 см', () => {
    expect(validateHeight(180).ok).toBe(true);
    expect(validateHeight(180.5).ok).toBe(false);
    expect(validateHeight(0).ok).toBe(false);
    expect(validateHeight(-180).ok).toBe(false);
    expect(validateHeight(251).ok).toBe(false);
  });

  it('возраст: 14..100', () => {
    expect(validateAge(25).ok).toBe(true);
    expect(validateAge(13).ok).toBe(false);
    expect(validateAge(101).ok).toBe(false);
    expect(validateAge(0).ok).toBe(false);
    expect(validateAge(-5).ok).toBe(false);
  });

  it('граммы: 1..5000', () => {
    expect(validateGrams(150).ok).toBe(true);
    expect(validateGrams(0).ok).toBe(false);
    expect(validateGrams(-150).ok).toBe(false);
    expect(validateGrams(5001).ok).toBe(false);
    expect(validateGrams('').ok).toBe(false);
  });

  it('калории: целые 800..6000', () => {
    expect(validateCalories(2188).ok).toBe(true);
    expect(validateCalories(799).ok).toBe(false);
    expect(validateCalories(6001).ok).toBe(false);
    expect(validateCalories(0).ok).toBe(false);
    expect(validateCalories(-2188).ok).toBe(false);
    expect(validateCalories(2188.5).ok).toBe(false);
  });

  it('макросы: целые 0..1000 г, ноль разрешён', () => {
    expect(validateMacroGrams(0).ok).toBe(true);
    expect(validateMacroGrams(158).ok).toBe(true);
    expect(validateMacroGrams(-1).ok).toBe(false);
    expect(validateMacroGrams(1001).ok).toBe(false);
  });
});

describe('validateFoodName', () => {
  it('принимает нормальное название', () => {
    expect(validateFoodName('Куриная грудка')).toMatchObject({ ok: true, value: 'Куриная грудка' });
  });

  it('обрезает пробелы', () => {
    expect(validateFoodName('  Овсянка  ').value).toBe('Овсянка');
  });

  it('отклоняет пустое и слишком длинное', () => {
    expect(validateFoodName('').ok).toBe(false);
    expect(validateFoodName('    ').ok).toBe(false);
    expect(validateFoodName(null).ok).toBe(false);
    expect(validateFoodName('я'.repeat(61))).toMatchObject({ ok: false, error: 'err.tooLong' });
    expect(validateFoodName('я'.repeat(60)).ok).toBe(true);
  });
});

describe('validateBirthDate', () => {
  it('принимает нормальную дату', () => {
    expect(validateBirthDate(new Date(2001, 7, 1), TODAY).ok).toBe(true);
  });

  it('отклоняет слишком юных', () => {
    expect(validateBirthDate(new Date(2020, 0, 1), TODAY)).toMatchObject({ ok: false, error: 'err.tooYoung' });
  });

  it('отклоняет нереальный возраст', () => {
    expect(validateBirthDate(new Date(1850, 0, 1), TODAY)).toMatchObject({ ok: false, error: 'err.tooOld' });
  });

  it('отклоняет будущее', () => {
    expect(validateBirthDate(new Date(2030, 0, 1), TODAY).ok).toBe(false);
  });

  it('отклоняет битую дату', () => {
    expect(validateBirthDate('вчера', TODAY)).toMatchObject({ ok: false, error: 'err.badDate' });
    expect(validateBirthDate(NaN, TODAY).ok).toBe(false);
  });

  it('граница ровно 14 лет проходит', () => {
    expect(validateBirthDate(new Date(2012, 7, 11), TODAY).ok).toBe(true);
  });
});

describe('validateTargetDate', () => {
  it('принимает дату в будущем', () => {
    expect(validateTargetDate(new Date(2027, 0, 19), TODAY).ok).toBe(true);
  });

  it('отклоняет сегодня и прошлое', () => {
    expect(validateTargetDate(TODAY, TODAY)).toMatchObject({ ok: false, error: 'err.dateInPast' });
    expect(validateTargetDate(new Date(2020, 0, 1), TODAY).ok).toBe(false);
  });

  it('отклоняет дальше 10 лет', () => {
    expect(validateTargetDate(new Date(2040, 0, 1), TODAY)).toMatchObject({ ok: false, error: 'err.dateTooFar' });
  });

  it('завтра проходит', () => {
    expect(validateTargetDate(new Date(2026, 7, 12), TODAY).ok).toBe(true);
  });
});

describe('validateTargetWeight', () => {
  it('принимает разумную цель', () => {
    expect(validateTargetWeight(81, 90).ok).toBe(true);
    expect(validateTargetWeight(95, 90).ok).toBe(true);
  });

  it('отклоняет цель дальше 50% от текущего веса', () => {
    expect(validateTargetWeight(40, 90)).toMatchObject({ ok: false, error: 'err.targetTooFar' });
    expect(validateTargetWeight(200, 90).ok).toBe(false);
  });

  it('наследует границы обычного веса', () => {
    expect(validateTargetWeight(0, 90).ok).toBe(false);
    expect(validateTargetWeight(-81, 90).ok).toBe(false);
    expect(validateTargetWeight('', 90).ok).toBe(false);
  });

  it('без текущего веса проверяет только границы', () => {
    expect(validateTargetWeight(81, 0).ok).toBe(true);
  });
});

describe('validateProfile', () => {
  const valid = {
    sex: SEX.MALE,
    birthDate: new Date(2001, 7, 1),
    heightCm: 180,
    weightKg: 90,
    activity: ACTIVITY.LIGHT,
    targetWeightKg: 81,
  };

  it('полный профиль проходит', () => {
    expect(validateProfile(valid, TODAY)).toEqual({ ok: true, errors: [] });
  });

  it('собирает все ошибки разом', () => {
    const result = validateProfile({}, TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors.map((e) => e.field).sort()).toEqual(
      ['activity', 'birthDate', 'heightCm', 'sex', 'targetWeightKg', 'weightKg'].sort(),
    );
  });

  it('находит одно битое поле среди валидных', () => {
    const result = validateProfile({ ...valid, heightCm: 0 }, TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].field).toBe('heightCm');
  });

  it('не падает на null', () => {
    expect(validateProfile(null, TODAY).ok).toBe(false);
  });
});
