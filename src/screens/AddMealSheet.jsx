/**
 * «Добавить с ИИ» — ввод еды словами и подтверждение оценённых порций.
 *
 * Вёрстка следует присланному макету: описание, плашка с пояснением, карточка
 * со списком блюд, блок «Как мы оцениваем вес», кнопка добавления блюда,
 * итог с раскрытием КБЖУ и кнопка расчёта.
 *
 * Шаг подтверждения существует потому, что человек почти никогда не пишет граммы.
 * Приложение всё равно вынуждено решить, что «немного» — это 50 г, и молчать об
 * этом нельзя: пользователь должен видеть подставленное и иметь возможность
 * не согласиться.
 */

import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { Sheet } from '../components/Sheet.jsx';
import { parseMeal } from '../lib/parse.js';
import { parseTextWithAI } from '../lib/recognize.js';
import { buildMeal } from '../lib/meal.js';
import { validateGrams } from '../lib/validate.js';
import { haptic } from '../lib/tg.js';

export function AddMealSheet({ date, onClose, onCreated }) {
  const { t, dispatch } = useApp();

  const [text, setText] = useState('');
  const [items, setItems] = useState(null); // null — ещё не разбирали
  const [unmatched, setUnmatched] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [showMacros, setShowMacros] = useState(false);
  const [adding, setAdding] = useState(false);

  const canSubmit = text.trim().length > 1 && !busy;

  const recognise = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);

    try {
      const local = parseMeal(text);
      let found = local.items;
      let leftover = local.unmatched;

      // К модели идём, только если локально не понято ничего: каждый вызов платный.
      if (found.length === 0) {
        const ai = await parseTextWithAI(text.trim());
        found = ai.items;
        leftover = [];
      }

      if (found.length === 0) {
        setError('Не удалось понять описание. Попробуйте назвать блюда проще.');
        return;
      }

      haptic.success();
      setItems(found);
      setUnmatched(leftover);
    } catch (caught) {
      haptic.error();
      setError(
        caught.code === 'unconfigured'
          ? 'Разбор через ИИ не настроен, а локально это описание не распознаётся.'
          : caught.code === 'network'
            ? 'Сервер недоступен. Попробуйте описать блюда привычными словами.'
            : caught.code === 'rate'
              ? 'Слишком много запросов подряд. Подождите минуту.'
              : 'Не удалось разобрать описание.',
      );
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!items?.length) return;
    haptic.success();
    const meal = buildMeal(items, { source: 'text', createdAt: mealDate(date) });
    if (unmatched.length > 0) meal.unmatched = unmatched;
    dispatch({ type: 'addEntries', date, entries: [meal] });
    onCreated(meal);
  };

  const totals = (items ?? []).reduce(
    (acc, item) => ({
      grams: acc.grams + item.grams,
      calories: acc.calories + item.calories,
      protein: acc.protein + item.protein,
      fat: acc.fat + item.fat,
      carbs: acc.carbs + item.carbs,
    }),
    { grams: 0, calories: 0, protein: 0, fat: 0, carbs: 0 },
  );

  return (
    <Sheet open onClose={onClose} title={t('add.aiTitle')}>
      <p className="-mt-1 mb-4 text-[14px] text-muted">{t('add.aiSubtitle')}</p>

      {/* ── Описание приёма пищи ───────────────────────────── */}
      <div className="relative">
        <textarea
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            // Правка описания обнуляет прошлый разбор: показывать оценки
            // для другого текста — прямой путь записать не то, что съели.
            if (items) {
              setItems(null);
              setUnmatched([]);
            }
          }}
          rows={2}
          autoFocus
          placeholder={t('add.aiPlaceholder')}
          className="w-full resize-none rounded-2xl border-2 border-accent bg-card p-4 pr-16 text-[16px]
                     leading-snug text-ink outline-none transition placeholder:text-muted"
        />

        <button
          type="button"
          onClick={recognise}
          disabled={!canSubmit}
          aria-label={t('add.recognise')}
          className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full
                     bg-[#EA5B0C] text-white transition active:scale-90 disabled:opacity-40"
        >
          {busy ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>

      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}

      {/* ── Плашка с пояснением ────────────────────────────── */}
      {items && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-accent-soft p-4">
          <InfoIcon />
          <p className="text-[14px] leading-snug text-accent-strong">{t('add.reviewHint')}</p>
        </div>
      )}

      {/* ── Список распознанных блюд ───────────────────────── */}
      {items && (
        <>
          <ul className="mt-4 overflow-hidden rounded-2xl bg-card shadow-card">
            {items.map((item, index) => (
              <PortionRow
                key={item.id}
                item={item}
                first={index === 0}
                t={t}
                onChange={(grams) =>
                  setItems((current) => current.map((entry, i) => (i === index ? rescale(entry, grams) : entry)))
                }
              />
            ))}
          </ul>

          {unmatched.length > 0 && (
            <div className="mt-4 rounded-2xl border border-fat/40 bg-fat-soft p-4">
              <p className="text-[14px] font-semibold text-ink">{t('add.notUnderstood')}</p>
              <p className="mt-0.5 text-[13px] text-muted">{unmatched.join(' · ')}</p>
            </div>
          )}

          {/* ── Пояснение и добавление блюда ────────────────── */}
          <div className="mt-4 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[14px] font-medium text-accent">
                <InfoIcon />
                {t('add.howWeEstimate')}
              </p>
              <p className="mt-1 text-[13px] leading-snug text-muted">{t('add.howWeEstimateText')}</p>
            </div>

            <button
              type="button"
              onClick={() => setAdding(true)}
              className="shrink-0 rounded-full border border-hair px-4 py-2.5 text-[14px] font-medium
                         text-ink transition active:scale-95"
            >
              + {t('add.addDish')}
            </button>
          </div>

          {adding && (
            <AddDishRow
              t={t}
              onCancel={() => setAdding(false)}
              onAdd={(newItems) => {
                setItems((current) => [...current, ...newItems]);
                setAdding(false);
                haptic.success();
              }}
            />
          )}

          {/* ── Итог ───────────────────────────────────────── */}
          <div className="mt-4 rounded-2xl bg-bg p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <PieIcon />
                <div>
                  <p className="text-[13px] text-muted">{t('add.total')}</p>
                  <p className="mt-0.5 text-[18px] font-bold text-ink">
                    ≈ {totals.grams} {t('common.grams')} • {totals.calories} {t('common.kcal')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowMacros((open) => !open)}
                aria-expanded={showMacros}
                className="flex shrink-0 items-center gap-1 text-[14px] font-medium text-accent"
              >
                {t('add.showMacros')}
                <svg
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 transition-transform ${showMacros ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            {showMacros && (
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-hair pt-3">
                {[
                  { key: 'protein', value: totals.protein },
                  { key: 'fat', value: totals.fat },
                  { key: 'carbs', value: totals.carbs },
                ].map((macro) => (
                  <div key={macro.key} className="text-center">
                    <p className="text-[12px] text-muted">{t(`metric.${macro.key}`)}</p>
                    <p className="text-[17px] font-bold text-ink">
                      {macro.value} {t('common.grams')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button type="button" onClick={save} className="btn-primary mt-4">
            {t('add.confirm')}
          </button>
        </>
      )}
    </Sheet>
  );
}

/**
 * Строка одного блюда: название, названное количество, оценка веса и правка.
 *
 * Первая строка обведена акцентом — так на макете отмечено, что вес
 * редактируется прямо здесь, и взгляд цепляется за эту возможность.
 */
function PortionRow({ item, first, onChange, t }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(item.grams));

  const check = validateGrams(draft);

  const apply = () => {
    if (!check.ok) return;
    onChange(check.value);
    setEditing(false);
    haptic.light();
  };

  return (
    <li className="hairline flex items-center gap-2 p-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-semibold text-ink">{item.name}</p>
        <p className="truncate text-[13px] text-muted">
          {item.explicitAmount ? saidAmount(item) : t('add.onePortion')}
        </p>
      </div>

      {editing ? (
        <>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && apply()}
            inputMode="numeric"
            autoFocus
            aria-label={t('add.grams')}
            className={`w-[86px] shrink-0 rounded-xl2 border-2 bg-card px-2 py-2.5 text-center text-[16px]
                        font-bold text-ink outline-none ${check.ok ? 'border-accent' : 'border-danger'}`}
          />
          <button
            type="button"
            onClick={apply}
            disabled={!check.ok}
            className="shrink-0 rounded-full border border-accent px-4 py-2.5 text-[14px] font-medium
                       text-accent transition active:scale-95 disabled:opacity-40"
          >
            {t('common.save')}
          </button>
        </>
      ) : (
        <>
          <span className="shrink-0 rounded-xl2 border border-hair px-3.5 py-2 text-center">
            <span className="block text-[16px] font-bold leading-tight text-ink">
              ≈ {item.grams} {t('common.grams')}
            </span>
            <span className="block text-[11px] leading-tight text-muted">{t('add.estimate')}</span>
          </span>

          <button
            type="button"
            onClick={() => {
              setDraft(String(item.grams));
              setEditing(true);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-[14px]
                        font-medium transition active:scale-95
                        ${first ? 'border-accent text-accent' : 'border-hair text-ink'}`}
          >
            {t('common.change')} ✏️
          </button>
        </>
      )}
    </li>
  );
}

/** Добавление блюда вручную к уже разобранному списку. */
function AddDishRow({ onAdd, onCancel, t }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);

  const submit = () => {
    const parsed = parseMeal(value);
    if (parsed.items.length === 0) {
      setError(t('add.dishNotUnderstood'));
      return;
    }
    onAdd(parsed.items);
  };

  return (
    <div className="mt-3 rounded-2xl bg-card p-4 shadow-card">
      <input
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setError(null);
        }}
        onKeyDown={(event) => event.key === 'Enter' && submit()}
        autoFocus
        placeholder={t('add.dishPlaceholder')}
        className="w-full rounded-xl2 border-2 border-hair bg-card px-4 py-3 text-[16px] text-ink
                   outline-none transition placeholder:text-muted focus:border-accent"
      />

      {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-full border border-hair py-2.5 text-[14px] font-medium text-ink
                     transition active:scale-95"
        >
          {t('common.cancel')}
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={value.trim() === ''}
          className="flex-1 rounded-full bg-accent py-2.5 text-[14px] font-semibold
                     text-[rgb(var(--c-accent-ink))] transition active:scale-95 disabled:opacity-40"
        >
          {t('common.add')}
        </button>
      </div>
    </div>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" strokeLinecap="round" />
    </svg>
  );
}

/** Кружок-диаграмма у итоговой строки — как на макете. */
function PieIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-6 w-6 shrink-0" aria-hidden>
      <circle cx="12" cy="12" r="10" className="fill-accent" />
      <path d="M12 12 L12 2 A10 10 0 0 1 21.5 9 Z" className="fill-fat" />
      <path d="M12 12 L21.5 9 A10 10 0 0 1 19 19 Z" className="fill-prot" />
    </svg>
  );
}

/** Слова, которыми человек назвал количество: «2 шт.», «полтарелки», «немного». */
function saidAmount(item) {
  const words = item.amount?.words ?? [];
  if (words.length === 0) return '';

  const onlyNumber = words.length === 1 && /^\d+([.,]\d+)?$/.test(words[0]);
  return onlyNumber ? `${words[0]} шт.` : words.join(' ');
}

/**
 * Пересчёт позиции под новый вес.
 *
 * Считаем от текущих значений пропорцией. Множитель применяется к исходным
 * числам позиции, а не к уже пересчитанным, поэтому повторные правки
 * не накапливают ошибку округления.
 */
function rescale(item, grams) {
  const factor = grams / Math.max(item.grams, 1);
  return {
    ...item,
    grams,
    calories: Math.round(item.calories * factor),
    protein: Math.round(item.protein * factor),
    fat: Math.round(item.fat * factor),
    carbs: Math.round(item.carbs * factor),
    explicitAmount: true,
    amount: { ...item.amount, words: [`${grams} г`] },
  };
}

/** Время записи: сегодня — текущее, прошедший день — полночь. */
function mealDate(date) {
  const now = new Date();
  const target = new Date(date);
  if (target.toDateString() === now.toDateString()) return now;
  target.setHours(0, 0, 0, 0);
  return target;
}
