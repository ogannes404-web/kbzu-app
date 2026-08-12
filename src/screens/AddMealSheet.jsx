/**
 * «Добавить с ИИ» — нижняя шторка ввода еды текстом.
 *
 * Поведение как в оригинале: человек описывает приём пищи словами, жмёт «Добавить»,
 * и сразу открывается карточка получившегося блюда, где всё можно поправить.
 * Промежуточного экрана «проверьте, что я понял» нет — правки живут в самой карточке.
 *
 * Разбор двухступенчатый и экономный:
 *   1. Локальный парсер — мгновенно и бесплатно, покрывает большинство фраз;
 *   2. Модель — только если локально не разобралось ничего. Каждый такой вызов
 *      стоит денег, поэтому просто так его не дёргаем.
 */

import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { Sheet } from '../components/Sheet.jsx';
import { parseMeal } from '../lib/parse.js';
import { parseTextWithAI } from '../lib/recognize.js';
import { buildMeal } from '../lib/meal.js';
import { haptic } from '../lib/tg.js';

const EXAMPLES = [
  'полтарелки борща и 2 куска хлеба',
  'овсянка, банан и кофе с молоком',
  '150 г куриной грудки с гречкой',
];

export function AddMealSheet({ date, onClose, onCreated }) {
  const { t, dispatch } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const canSubmit = text.trim().length > 1 && !busy;

  const submit = async () => {
    if (!canSubmit) return;

    setBusy(true);
    setError(null);

    try {
      const local = parseMeal(text);
      let items = local.items;
      let leftover = local.unmatched;

      // Локально не разобралось ничего — только тогда идём к модели.
      if (items.length === 0) {
        const ai = await parseTextWithAI(text.trim());
        items = ai.items;
        leftover = [];
      }

      if (items.length === 0) {
        setError('Не удалось понять описание. Попробуйте назвать блюдо проще.');
        return;
      }

      const meal = buildMeal(items, { source: 'text', createdAt: mealDate(date) });
      // Непонятое сохраняем внутри блюда: карточка предложит дополнить через ИИ,
      // вместо того чтобы молча занизить калорийность.
      if (leftover.length > 0) meal.unmatched = leftover;

      dispatch({ type: 'addEntries', date, entries: [meal] });
      haptic.success();
      onCreated(meal);
    } catch (caught) {
      haptic.error();
      setError(
        caught.code === 'unconfigured'
          ? 'Разбор через ИИ не настроен на сервере, а локально это описание не распознаётся.'
          : caught.code === 'network'
            ? 'Сервер недоступен. Попробуйте описать блюдо привычными словами.'
            : caught.code === 'rate'
              ? 'Слишком много запросов подряд. Подождите минуту.'
              : 'Не удалось разобрать описание.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={t('add.aiTitle')}>
      <p className="-mt-1 mb-4 text-[13px] text-muted">{t('add.aiSubtitle')}</p>

      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        autoFocus
        placeholder={t('add.aiPlaceholder')}
        className="w-full resize-none rounded-xl2 border-2 border-hair bg-card p-4 text-[16px] leading-snug
                   text-ink outline-none transition placeholder:text-muted focus:border-accent"
      />

      <div className="mt-3 flex items-start gap-2 rounded-xl2 bg-accent-soft p-3.5">
        <span className="mt-0.5 shrink-0 text-accent">ⓘ</span>
        <p className="text-[13px] leading-snug text-accent-strong">{t('add.aiHint')}</p>
      </div>

      {text.trim() === '' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setText(example)}
              className="rounded-full bg-bg px-3 py-1.5 text-[12px] text-muted transition active:scale-95"
            >
              {example}
            </button>
          ))}
        </div>
      )}

      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={!canSubmit}
        className="btn-dark mt-4 flex items-center justify-center gap-2 disabled:opacity-40"
      >
        {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-bg/40 border-t-bg" />}
        {t('common.add')}
      </button>
    </Sheet>
  );
}

/**
 * Отметка времени записи: для сегодняшнего дня — сейчас, для прошедшего — полночь.
 * Подставлять текущее время к вчерашней дате бессмысленно.
 */
function mealDate(date) {
  const now = new Date();
  const target = new Date(date);
  if (target.toDateString() === now.toDateString()) return now;
  target.setHours(0, 0, 0, 0);
  return target;
}
