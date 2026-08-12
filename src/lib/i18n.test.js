import { describe, it, expect } from 'vitest';
import { pluralRu, translate, detectLang, DICTS, LANGS } from './i18n.js';

describe('pluralRu', () => {
  const day = (n) => pluralRu(n, 'день', 'дня', 'дней');

  it('единственное число', () => {
    expect(day(1)).toBe('день');
    expect(day(21)).toBe('день');
    expect(day(101)).toBe('день');
  });

  it('форма для 2-4', () => {
    expect(day(2)).toBe('дня');
    expect(day(4)).toBe('дня');
    expect(day(22)).toBe('дня');
  });

  it('форма для 5 и больше', () => {
    expect(day(5)).toBe('дней');
    expect(day(0)).toBe('дней');
    expect(day(100)).toBe('дней');
  });

  it('исключение 11-14', () => {
    expect(day(11)).toBe('дней');
    expect(day(12)).toBe('дней');
    expect(day(13)).toBe('дней');
    expect(day(14)).toBe('дней');
    expect(day(111)).toBe('дней');
  });

  it('мусор и отрицательные не роняют', () => {
    expect(day(NaN)).toBe('дней');
    expect(day(null)).toBe('дней');
    expect(day(-1)).toBe('день');
  });
});

describe('translate', () => {
  it('находит строку', () => {
    expect(translate('ru', 'common.continue')).toBe('Продолжить');
    expect(translate('en', 'common.continue')).toBe('Continue');
  });

  it('подставляет параметры', () => {
    expect(translate('ru', 'stats.days', { n: 30 })).toBe('30 дней');
  });

  it('подставляет один параметр во все вхождения', () => {
    expect(translate('ru', 'err.tooSmall', { min: 5 })).toContain('5');
  });

  it('неизвестный ключ возвращает сам ключ — так пропажа заметна в интерфейсе', () => {
    expect(translate('ru', 'нет.такого.ключа')).toBe('нет.такого.ключа');
  });

  it('неизвестный язык падает обратно на русский', () => {
    expect(translate('de', 'common.continue')).toBe('Продолжить');
  });
});

describe('detectLang', () => {
  it('распознаёт поддерживаемые языки', () => {
    expect(detectLang('ru')).toBe('ru');
    expect(detectLang('en-US')).toBe('en');
    expect(detectLang('EN')).toBe('en');
  });

  it('всё остальное — русский по умолчанию', () => {
    expect(detectLang('de')).toBe('ru');
    expect(detectLang('')).toBe('ru');
    expect(detectLang(null)).toBe('ru');
    expect(detectLang(undefined)).toBe('ru');
  });
});

describe('полнота словарей', () => {
  it('в английском словаре нет ключей, которых нет в русском', () => {
    const missing = Object.keys(DICTS.en).filter((key) => !(key in DICTS.ru));
    expect(missing).toEqual([]);
  });

  it('русские ключи переведены на английский', () => {
    const missing = Object.keys(DICTS.ru).filter((key) => !(key in DICTS.en));
    expect(missing).toEqual([]);
  });

  it('нет пустых строк', () => {
    for (const lang of LANGS) {
      const empty = Object.entries(DICTS[lang]).filter(([, value]) => String(value).trim() === '');
      expect(empty).toEqual([]);
    }
  });
});
