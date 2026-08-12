/**
 * Валидация пользовательского ввода.
 *
 * Правило приложения: любое поле, которое пользователь может напечатать руками
 * (вес, рост, калории в профиле, граммы и КБЖУ блюда), проходит через эти функции.
 * Пока `ok === false`, кнопка сохранения/MainButton остаётся выключенной.
 *
 * Возвращают { ok, value, error } — error это ключ i18n, а не готовая строка,
 * чтобы сообщение переводилось вместе с остальным интерфейсом.
 */
import { LIMITS, toNumber } from './calc.js';

function fail(error, params) {
  return { ok: false, value: null, error, params };
}

function pass(value) {
  return { ok: true, value, error: null };
}

/**
 * Базовая проверка числа: пустая строка, буквы, Infinity и NaN отсекаются здесь,
 * поэтому дальше по коду можно не перепроверять тип.
 */
export function validateNumber(raw, { min, max, integer = false, field = 'value' }) {
  if (raw === null || raw === undefined) return fail('err.required');
  const asString = String(raw).trim();
  if (asString === '') return fail('err.required');

  const normalized = asString.replace(',', '.');
  if (!/^-?\d*\.?\d*$/.test(normalized)) return fail('err.notANumber');

  const num = Number(normalized);
  if (!Number.isFinite(num)) return fail('err.notANumber');
  if (integer && !Number.isInteger(num)) return fail('err.integerOnly');
  if (num < min) return fail('err.tooSmall', { min, max, field });
  if (num > max) return fail('err.tooBig', { min, max, field });

  return pass(num);
}

export const validateWeight = (raw) =>
  validateNumber(raw, { ...LIMITS.weightKg, field: 'weight' });

export const validateHeight = (raw) =>
  validateNumber(raw, { ...LIMITS.heightCm, integer: true, field: 'height' });

export const validateGrams = (raw) =>
  validateNumber(raw, { ...LIMITS.grams, field: 'grams' });

export const validateCalories = (raw) =>
  validateNumber(raw, { ...LIMITS.calories, integer: true, field: 'calories' });

/** Отдельный макронутриент при ручном редактировании плана или блюда. */
export const validateMacroGrams = (raw) =>
  validateNumber(raw, { min: 0, max: 1000, integer: true, field: 'macro' });

export const validateAge = (raw) =>
  validateNumber(raw, { ...LIMITS.ageYears, integer: true, field: 'age' });

/** Название блюда: не пустое, не длиннее 60 символов. */
export function validateFoodName(raw) {
  const value = String(raw ?? '').trim();
  if (value === '') return fail('err.required');
  if (value.length > 60) return fail('err.tooLong', { max: 60 });
  return pass(value);
}

/**
 * Дата рождения. Верхняя граница — 14 лет назад (детям приложение не считает),
 * нижняя — 100 лет назад.
 */
export function validateBirthDate(date, today = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return fail('err.badDate');

  const minDate = new Date(today.getFullYear() - LIMITS.ageYears.max, today.getMonth(), today.getDate());
  const maxDate = new Date(today.getFullYear() - LIMITS.ageYears.min, today.getMonth(), today.getDate());

  if (d > maxDate) return fail('err.tooYoung', { min: LIMITS.ageYears.min });
  if (d < minDate) return fail('err.tooOld', { max: LIMITS.ageYears.max });
  return pass(d);
}

/** Целевая дата: строго в будущем и не дальше 10 лет. */
export function validateTargetDate(date, today = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return fail('err.badDate');

  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const limit = new Date(today.getFullYear() + 10, today.getMonth(), today.getDate());

  if (d < tomorrow) return fail('err.dateInPast');
  if (d > limit) return fail('err.dateTooFar');
  return pass(d);
}

/**
 * Целевой вес относительно текущего. Разницу больше 50% от текущего веса
 * не пропускаем — это почти наверняка опечатка в пикере.
 */
export function validateTargetWeight(targetRaw, currentWeightKg) {
  const base = validateWeight(targetRaw);
  if (!base.ok) return base;

  const current = toNumber(currentWeightKg, 0);
  if (current > 0 && Math.abs(base.value - current) > current * 0.5) {
    return fail('err.targetTooFar');
  }
  return base;
}

/** Все проверки анкеты разом — используется перед расчётом плана. */
export function validateProfile(profile, today = new Date()) {
  const checks = {
    sex: profile?.sex ? pass(profile.sex) : fail('err.required'),
    birthDate: validateBirthDate(profile?.birthDate, today),
    heightCm: validateHeight(profile?.heightCm),
    weightKg: validateWeight(profile?.weightKg),
    activity: profile?.activity ? pass(profile.activity) : fail('err.required'),
    targetWeightKg: validateTargetWeight(profile?.targetWeightKg, profile?.weightKg),
  };

  const errors = Object.entries(checks)
    .filter(([, result]) => !result.ok)
    .map(([field, result]) => ({ field, error: result.error }));

  return { ok: errors.length === 0, errors };
}
