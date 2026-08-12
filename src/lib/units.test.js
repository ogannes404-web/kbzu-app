import { describe, it, expect } from 'vitest';
import {
  UNIT,
  kgToLb,
  lbToKg,
  cmToFeetInches,
  feetInchesToCm,
  formatHeight,
  formatWeight,
  heightOptions,
  weightOptions,
} from './units.js';
import { LIMITS } from './calc.js';

describe('вес: кг ↔ фунты', () => {
  it('переводит в обе стороны', () => {
    expect(kgToLb(90)).toBe(198);
    expect(lbToKg(198)).toBe(89.8);
  });

  it('round-trip не уводит больше чем на 0.5 кг', () => {
    for (const kg of [30, 55, 72.5, 90, 150, 300]) {
      expect(Math.abs(lbToKg(kgToLb(kg)) - kg)).toBeLessThanOrEqual(0.5);
    }
  });

  it('ноль, отрицательные и мусор не дают NaN', () => {
    expect(kgToLb(0)).toBe(0);
    expect(kgToLb(-90)).toBe(-198);
    expect(kgToLb('abc')).toBe(0);
    expect(kgToLb(NaN)).toBe(0);
    expect(lbToKg(undefined)).toBe(0);
  });
});

describe('рост: см ↔ футы/дюймы', () => {
  it('переводит в обе стороны', () => {
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 });
    expect(feetInchesToCm(5, 11)).toBe(180);
  });

  it('ровные футы', () => {
    expect(cmToFeetInches(183)).toEqual({ feet: 6, inches: 0 });
  });

  it('ноль и мусор не роняют', () => {
    expect(cmToFeetInches(0)).toEqual({ feet: 0, inches: 0 });
    expect(cmToFeetInches('abc')).toEqual({ feet: 0, inches: 0 });
    expect(feetInchesToCm(NaN, NaN)).toBe(0);
  });
});

describe('форматирование', () => {
  it('метрическая система', () => {
    expect(formatHeight(180, UNIT.METRIC)).toBe('180 см');
    expect(formatWeight(90, UNIT.METRIC)).toBe('90 кг');
    expect(formatWeight(72.5, UNIT.METRIC)).toBe('72.5 кг');
  });

  it('имперская система', () => {
    expect(formatHeight(180, UNIT.IMPERIAL)).toBe('5′ 11″');
    expect(formatWeight(90, UNIT.IMPERIAL)).toBe('198 фнт');
  });

  it('значения вне границ зажимаются, а не показываются как есть', () => {
    expect(formatHeight(0, UNIT.METRIC)).toBe('100 см');
    expect(formatHeight(9999, UNIT.METRIC)).toBe('250 см');
    expect(formatWeight(-50, UNIT.METRIC)).toBe('30 кг');
    expect(formatWeight(1e9, UNIT.METRIC)).toBe('300 кг');
  });

  it('мусор не даёт NaN в подписи', () => {
    expect(formatWeight(NaN, UNIT.METRIC)).toBe('30 кг');
    expect(formatHeight('abc', UNIT.METRIC)).toBe('100 см');
  });
});

describe('списки для колёс', () => {
  it('метрический рост покрывает весь диапазон с шагом 1 см', () => {
    const options = heightOptions(UNIT.METRIC);
    expect(options[0].value).toBe(LIMITS.heightCm.min);
    expect(options.at(-1).value).toBe(LIMITS.heightCm.max);
    expect(options).toHaveLength(LIMITS.heightCm.max - LIMITS.heightCm.min + 1);
  });

  it('имперский рост не содержит дублей подписей', () => {
    const labels = heightOptions(UNIT.IMPERIAL).map((o) => o.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('вес покрывает диапазон в обеих системах', () => {
    expect(weightOptions(UNIT.METRIC)[0].value).toBe(LIMITS.weightKg.min);
    expect(weightOptions(UNIT.METRIC).at(-1).value).toBe(LIMITS.weightKg.max);
    expect(weightOptions(UNIT.IMPERIAL).length).toBeGreaterThan(0);
  });

  it('все значения колёс — конечные числа', () => {
    for (const unit of [UNIT.METRIC, UNIT.IMPERIAL]) {
      for (const list of [heightOptions(unit), weightOptions(unit)]) {
        expect(list.every((o) => Number.isFinite(o.value))).toBe(true);
      }
    }
  });
});
