/** Форматирование и работа с календарём. Локаль берётся из настроек приложения. */
import { startOfDay, addDays } from './calc.js';

export const MONTHS = {
  ru: [
    'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
    'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь',
  ],
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
};

export const MONTHS_NOMINATIVE = {
  ru: [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
  ],
  en: MONTHS.en,
};

/** Неделя начинается с понедельника — как в оригинале (Пн…Вс). */
export const WEEKDAYS_SHORT = {
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

/** Ключ дня для хранилища дневника: YYYY-MM-DD в локальном времени, без UTC-сдвигов. */
export function dayKey(date) {
  const d = startOfDay(date) ?? startOfDay(new Date());
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function fromDayKey(key) {
  const [year, month, day] = String(key).split('-').map(Number);
  if (!year || !month || !day) return startOfDay(new Date());
  return new Date(year, month - 1, day);
}

export function isSameDay(a, b) {
  const x = startOfDay(a);
  const y = startOfDay(b);
  return Boolean(x && y && x.getTime() === y.getTime());
}

export function isToday(date) {
  return isSameDay(date, new Date());
}

/** Понедельник недели, в которую попадает дата. */
export function startOfWeek(date) {
  const d = startOfDay(date) ?? startOfDay(new Date());
  const shift = (d.getDay() + 6) % 7; // воскресенье (0) → 6
  return addDays(d, -shift);
}

/** Семь дней недели, начиная с понедельника. */
export function weekDays(date) {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Сетка месяца для раскрывающегося календаря: 6 строк по 7 дней. */
export function monthGrid(date) {
  const d = startOfDay(date) ?? startOfDay(new Date());
  const firstOfMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  const gridStart = startOfWeek(firstOfMonth);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

/** ДД.ММ.ГГГГ — формат, который используется на экране цели. */
export function formatDateShort(date) {
  const d = startOfDay(date);
  if (!d) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${d.getFullYear()}`;
}

/** «Август 2026» в шапке главного экрана. */
export function formatMonthYear(date, lang = 'ru') {
  const d = startOfDay(date);
  if (!d) return '—';
  const months = MONTHS_NOMINATIVE[lang] ?? MONTHS_NOMINATIVE.ru;
  return `${months[d.getMonth()]} ${d.getFullYear()}`;
}

/** Диапазон годов для пикера даты рождения: от 100 до 14 лет назад, свежие сверху. */
export function birthYears(today = new Date()) {
  const max = today.getFullYear() - 14;
  const min = today.getFullYear() - 100;
  const years = [];
  for (let y = max; y >= min; y -= 1) years.push(y);
  return years;
}
