/**
 * Перевод единиц для тумблера «Метрическая / Имперская».
 * Внутри приложения ВСЁ всегда хранится в кг и см — имперская система
 * существует только на уровне отображения и ввода.
 */
import { clamp, toNumber, LIMITS } from './calc.js';

export const UNIT = { METRIC: 'metric', IMPERIAL: 'imperial' };

const LB_PER_KG = 2.20462;
const CM_PER_INCH = 2.54;
const INCHES_PER_FOOT = 12;

export function kgToLb(kg) {
  return Math.round(toNumber(kg, 0) * LB_PER_KG);
}

export function lbToKg(lb) {
  return Math.round((toNumber(lb, 0) / LB_PER_KG) * 10) / 10;
}

export function cmToFeetInches(cm) {
  const totalInches = Math.round(toNumber(cm, 0) / CM_PER_INCH);
  return {
    feet: Math.floor(totalInches / INCHES_PER_FOOT),
    inches: totalInches % INCHES_PER_FOOT,
  };
}

export function feetInchesToCm(feet, inches) {
  const totalInches = toNumber(feet, 0) * INCHES_PER_FOOT + toNumber(inches, 0);
  return Math.round(totalInches * CM_PER_INCH);
}

/** Подпись роста для пикера и списков профиля. */
export function formatHeight(cm, unit) {
  const value = clamp(cm, LIMITS.heightCm.min, LIMITS.heightCm.max);
  if (unit === UNIT.IMPERIAL) {
    const { feet, inches } = cmToFeetInches(value);
    return `${feet}′ ${inches}″`;
  }
  return `${Math.round(value)} см`;
}

/** Подпись веса. Дробные килограммы показываем только если они есть. */
export function formatWeight(kg, unit) {
  const value = clamp(kg, LIMITS.weightKg.min, LIMITS.weightKg.max);
  if (unit === UNIT.IMPERIAL) return `${kgToLb(value)} фнт`;
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} кг`;
}

/** Значения для колеса роста в выбранной системе. */
export function heightOptions(unit) {
  const options = [];
  if (unit === UNIT.IMPERIAL) {
    for (let cm = LIMITS.heightCm.min; cm <= LIMITS.heightCm.max; cm += 1) {
      const { feet, inches } = cmToFeetInches(cm);
      options.push({ value: cm, label: `${feet}′ ${inches}″` });
    }
    // После округления в дюймы соседние сантиметры схлопываются в одну подпись —
    // оставляем только первый из каждой группы, иначе колесо «залипает».
    const seen = new Set();
    return options.filter((o) => (seen.has(o.label) ? false : seen.add(o.label)));
  }
  for (let cm = LIMITS.heightCm.min; cm <= LIMITS.heightCm.max; cm += 1) {
    options.push({ value: cm, label: `${cm} см` });
  }
  return options;
}

/** Значения для колеса веса. Шаг 1 кг / 1 фунт — как в оригинале. */
export function weightOptions(unit) {
  const options = [];
  if (unit === UNIT.IMPERIAL) {
    const minLb = kgToLb(LIMITS.weightKg.min);
    const maxLb = kgToLb(LIMITS.weightKg.max);
    for (let lb = minLb; lb <= maxLb; lb += 1) {
      options.push({ value: lbToKg(lb), label: `${lb} фнт` });
    }
    return options;
  }
  for (let kg = LIMITS.weightKg.min; kg <= LIMITS.weightKg.max; kg += 1) {
    options.push({ value: kg, label: `${kg} кг` });
  }
  return options;
}
