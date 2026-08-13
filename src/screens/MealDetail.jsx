/**
 * Экран блюда: порции, калории, состав и время приёма пищи.
 *
 * Всё правится здесь: количество порций пересчитывает КБЖУ, ингредиенты можно
 * убрать или добавить, а калории — переписать руками, если человек знает
 * точные цифры с упаковки.
 */

import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { ScreenHeader } from '../components/ScreenHeader.jsx';
import { Sheet } from '../components/Sheet.jsx';
import { Field } from '../components/Controls.jsx';
import { HealthBar } from '../components/Ring.jsx';
import { MACRO_TINTS } from './onboarding/FinishSteps.jsx';
import { WheelPicker } from '../components/WheelPicker.jsx';
import {
  withPortions,
  withIngredients,
  withManualNutrients,
  formatPortions,
  mealName,
  PORTION_LIMITS,
} from '../lib/meal.js';
import { formatHealthScore, healthScoreEmoji, clamp } from '../lib/calc.js';
import { validateCalories, validateMacroGrams, validateGrams, validateFoodName } from '../lib/validate.js';
import { parseTextWithAI, RecognitionError } from '../lib/recognize.js';
import { useBackButton } from '../lib/tgHooks.js';
import { haptic, showConfirm } from '../lib/tg.js';

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function MealDetail({ entry, date, onClose }) {
  const { t, dispatch } = useApp();
  const [meal, setMeal] = useState(entry);
  const [sheet, setSheet] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showRecommendations, setShowRecommendations] = useState(false);

  useBackButton(onClose);

  /** Любая правка сразу уходит в дневник: отдельной кнопки «сохранить» в оригинале нет. */
  const apply = (next) => {
    setMeal(next);
    dispatch({ type: 'updateEntry', date, id: entry.id, patch: next });
  };

  const changePortions = (delta) => {
    const next = clamp((meal.portions ?? 1) + delta, PORTION_LIMITS.min, PORTION_LIMITS.max);
    if (next === meal.portions) return;
    haptic.select();
    apply(withPortions(meal, next));
  };

  const removeIngredient = (id) => {
    const rest = meal.ingredients.filter((item) => item.id !== id);
    if (rest.length === 0) {
      haptic.warning();
      return;
    }
    haptic.light();
    apply({ ...withIngredients(meal, rest), name: meal.manualName ? meal.name : mealName(rest) });
  };

  const addIngredient = (ingredient) => {
    const next = [...meal.ingredients, ingredient];
    haptic.success();
    apply({ ...withIngredients(meal, next), name: meal.manualName ? meal.name : mealName(next) });
  };

  const remove = async () => {
    setMenuOpen(false);
    const confirmed = await showConfirm(t('entry.deleteConfirm', { name: meal.name }));
    if (!confirmed) return;
    dispatch({ type: 'removeEntry', date, id: entry.id });
    haptic.success();
    onClose();
  };

  const macros = [
    { key: 'protein', value: meal.protein },
    { key: 'fat', value: meal.fat },
    { key: 'carbs', value: meal.carbs },
  ];

  return (
    <div className="min-h-full bg-bg pb-28">
      <ScreenHeader
        title=""
        onClose={onClose}
        right={
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t('common.more')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-ink shadow-card transition active:scale-90"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="5" r="1" />
              <circle cx="12" cy="12" r="1" />
              <circle cx="12" cy="19" r="1" />
            </svg>
          </button>
        }
      />

      <div className="px-4">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setSheet('time')}
            className="rounded-full bg-card px-4 py-2 text-[13px] text-muted shadow-card transition active:scale-95"
          >
            {formatDateTime(meal.createdAt)} ✏️
          </button>
        </div>

        <h1 className="mt-3 text-[28px] font-bold leading-tight text-ink">{meal.name}</h1>

        {/* ── Порции и общий вес ─────────────────────────── */}
        <div className="mt-4 flex items-stretch gap-2">
          <div className="flex flex-1 items-center justify-between rounded-xl2 bg-card p-1.5 shadow-card">
            <StepperButton label="−" onClick={() => changePortions(-1)} disabled={(meal.portions ?? 1) <= PORTION_LIMITS.min} />
            <span className="px-1 text-center text-[15px] font-semibold text-ink">{formatPortions(meal.portions ?? 1)}</span>
            <StepperButton label="+" onClick={() => changePortions(1)} disabled={(meal.portions ?? 1) >= PORTION_LIMITS.max} />
          </div>

          <button
            type="button"
            onClick={() => setSheet('grams')}
            className="flex items-center gap-2 rounded-xl2 bg-card px-3.5 py-2 text-left shadow-card transition active:scale-95"
          >
            <span>
              <span className="block text-[12px] text-muted">{t('meal.totalWeight')}</span>
              <span className="block text-[15px] font-bold text-ink">
                {meal.grams} {t('common.grams')}
              </span>
            </span>
            <span className="text-[13px]">✏️</span>
          </button>
        </div>

        {/* ── Калории и БЖУ ──────────────────────────────── */}
        <section className="mt-3 rounded-card bg-card p-4 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] text-muted">🔥 {t('metric.calories')}</p>
              <p className="mt-0.5 text-[40px] font-bold leading-none text-ink">{meal.calories}</p>
            </div>

            <button
              type="button"
              onClick={() => setSheet('nutrients')}
              className="flex items-center gap-1.5 rounded-xl2 bg-bg px-3 py-2 text-[13px] font-medium text-ink
                         transition active:scale-95"
            >
              ✏️ {t('common.edit')}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {macros.map((macro) => {
              const tint = MACRO_TINTS[macro.key];
              return (
                <div key={macro.key} className="rounded-xl2 bg-bg p-3">
                  <span className="flex items-center justify-between">
                    <span className="text-[12px] text-muted">{t(`metric.${macro.key}`)}</span>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${tint.badge}`}>
                      {t(`metric.${macro.key}.short`)}
                    </span>
                  </span>
                  <span className="mt-1 block text-[22px] font-bold text-ink">{macro.value}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 rounded-xl2 bg-bg p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">💗 {t('home.health')}</span>
              <span className="flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-bold text-[rgb(var(--c-accent-ink))]">
                {formatHealthScore(meal.quality)}/10 <span aria-hidden>{healthScoreEmoji(meal.quality)}</span>
              </span>
            </div>
            <HealthBar value={meal.quality} goal={10} />
          </div>

          {meal.manualNutrients && (
            <p className="mt-3 rounded-lg bg-fat-soft px-3 py-2 text-[12px] leading-snug text-muted">
              КБЖУ задано вручную и больше не пересчитывается по составу.
            </p>
          )}
        </section>

        {/* ── Рекомендации ───────────────────────────────── */}
        <button
          type="button"
          onClick={() => setShowRecommendations((open) => !open)}
          aria-expanded={showRecommendations}
          className="mt-3 flex w-full items-center gap-2.5 rounded-card bg-card p-3.5 shadow-card transition active:scale-[.99]"
        >
          <span className="rounded-md bg-violet2 px-2 py-1 text-[11px] font-bold text-white">AI ✦</span>
          <span className="flex-1 text-left text-[15px] font-semibold text-ink">{t('meal.recommendations')}</span>
          <svg
            viewBox="0 0 24 24"
            className={`h-4 w-4 text-muted transition-transform ${showRecommendations ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {showRecommendations && (
          <div className="mt-2 rounded-card bg-card p-4 text-[14px] leading-snug text-muted shadow-card">
            {meal.recommendations ?? t('meal.noRecommendations')}
          </div>
        )}

        {/* ── Ингредиенты ────────────────────────────────── */}
        <div className="mb-2 mt-5 flex items-center gap-2">
          <h2 className="text-[18px] font-bold text-ink">{t('meal.ingredients')}</h2>
          <span className="rounded-full bg-accent px-2 py-0.5 text-[12px] font-bold text-[rgb(var(--c-accent-ink))]">
            {meal.ingredients.length}
          </span>
        </div>

        <ul className="space-y-2">
          {meal.ingredients.map((ingredient) => (
            <li key={ingredient.id} className="flex items-center gap-2 rounded-xl2 bg-card p-3 shadow-card">
              <button
                type="button"
                onClick={() => removeIngredient(ingredient.id)}
                aria-label={t('common.delete')}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition active:scale-90"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-ink">{ingredient.name}</span>
                <span className="block truncate text-[12px] text-muted">
                  {ingredient.grams} {t('common.grams')}
                  {/*
                    Показываем, по какому продукту посчитаны цифры, если он назван
                    иначе, чем написал человек. Иначе непонятно, откуда взялись
                    калории у «куриных ножек», и ошибку в подборе не заметить.
                  */}
                  {ingredient.catalogName && ingredient.catalogName !== ingredient.name && (
                    <span> · {t('meal.countedAs', { name: ingredient.catalogName.toLowerCase() })}</span>
                  )}
                </span>
              </span>

              <span className="shrink-0 rounded-lg bg-bg px-2.5 py-1.5 text-[13px] font-medium text-ink">
                {ingredient.calories} {t('common.kcal')}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => setSheet('ingredient')}
        className="fixed right-4 z-30 flex items-center gap-2 rounded-full bg-accent py-4 pl-5 pr-6
                   text-[15px] font-semibold text-[rgb(var(--c-accent-ink))] shadow-fab transition active:scale-95"
        style={{ bottom: 'calc(20px + var(--tg-safe-bottom))' }}
      >
        ✦ {t('meal.refineWithAI')}
      </button>

      {/* ── Модалки ────────────────────────────────────── */}
      {sheet === 'ingredient' && (
        <IngredientSheet onClose={() => setSheet(null)} onAdd={addIngredient} t={t} />
      )}

      {sheet === 'nutrients' && (
        <NutrientsSheet meal={meal} onClose={() => setSheet(null)} onSave={(values) => apply(withManualNutrients(meal, values))} t={t} />
      )}

      {sheet === 'grams' && (
        <GramsSheet
          meal={meal}
          onClose={() => setSheet(null)}
          onSave={(grams) => apply(withManualNutrients(meal, { ...meal.base, grams }))}
          t={t}
        />
      )}

      {sheet === 'time' && (
        <TimeSheet
          createdAt={meal.createdAt}
          onClose={() => setSheet(null)}
          onSave={(iso) => apply({ ...meal, createdAt: iso })}
          t={t}
        />
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={t('common.more')}>
        <div className="pb-2">
          <button
            type="button"
            onClick={remove}
            className="w-full rounded-xl2 py-3.5 text-left text-[16px] text-danger transition active:bg-bg"
          >
            {t('entry.delete')}
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function StepperButton({ label, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl2 bg-bg text-[19px] font-semibold
                 text-ink transition active:scale-90 disabled:opacity-30"
    >
      {label}
    </button>
  );
}

/**
 * Добавление ингредиента.
 *
 * По умолчанию КБЖУ считает модель — человеку достаточно названия и веса.
 * Тумблер выключает это и открывает поля для ручного ввода: так делают,
 * когда цифры известны точно, например с упаковки.
 */
function IngredientSheet({ onClose, onAdd, t }) {
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('');
  const [useAI, setUseAI] = useState(true);
  const [manual, setManual] = useState({ calories: '', protein: '', fat: '', carbs: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const nameCheck = validateFoodName(name);
  const gramsCheck = validateGrams(grams);

  const manualChecks = {
    calories: validateCalories(manual.calories || '0'),
    protein: validateMacroGrams(manual.protein || '0'),
    fat: validateMacroGrams(manual.fat || '0'),
    carbs: validateMacroGrams(manual.carbs || '0'),
  };

  const manualOk = Object.values(manualChecks).every((check) => check.ok);
  const canSubmit = nameCheck.ok && gramsCheck.ok && (useAI || manualOk) && !busy;

  const submit = async () => {
    if (!canSubmit) return;

    if (!useAI) {
      onAdd({
        id: `ing-${Date.now()}`,
        name: nameCheck.value,
        grams: gramsCheck.value,
        calories: Number(manual.calories || 0),
        protein: Number(manual.protein || 0),
        fat: Number(manual.fat || 0),
        carbs: Number(manual.carbs || 0),
        quality: 5,
      });
      onClose();
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const result = await parseTextWithAI(`${nameCheck.value}, ${gramsCheck.value} г`);
      const item = result.items[0];
      if (!item) throw new RecognitionError('empty', '');
      onAdd({ ...item, id: `ing-${Date.now()}`, name: nameCheck.value, grams: gramsCheck.value });
      onClose();
    } catch (caught) {
      setError(
        caught.code === 'unconfigured'
          ? 'Расчёт через ИИ не настроен. Выключите тумблер и введите КБЖУ вручную.'
          : caught.code === 'network'
            ? 'Сервер недоступен. Выключите тумблер и введите КБЖУ вручную.'
            : 'Не удалось рассчитать. Попробуйте ввести КБЖУ вручную.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={t('meal.addIngredient')}>
      <p className="-mt-1 mb-4 text-[13px] text-muted">{t('meal.addIngredientHint')}</p>

      <div className="space-y-3">
        <Field label={t('meal.ingredient')} value={name} onChange={setName} placeholder={t('meal.ingredientPlaceholder')} inputMode="text" autoFocus />
        <Field label={t('profile.weight')} value={grams} onChange={setGrams} suffix={t('common.grams')} placeholder="0" />
      </div>

      <div className="mt-4 rounded-xl2 bg-bg p-3.5">
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block text-[15px] font-semibold text-ink">{t('meal.fillWithAI')}</span>
            <span className="block text-[12px] text-muted">{t('meal.fillWithAIHint')}</span>
          </span>
          <input type="checkbox" checked={useAI} onChange={(event) => setUseAI(event.target.checked)} className="peer sr-only" />
          <span
            onClick={() => setUseAI((value) => !value)}
            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition ${useAI ? 'bg-accent' : 'bg-hair'}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${useAI ? 'left-6' : 'left-1'}`}
            />
          </span>
        </label>

        {useAI ? (
          <p className="mt-2.5 text-center text-[13px] text-muted">✦ {t('meal.aiWillCalculate')}</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Field label={t('metric.calories')} value={manual.calories} onChange={(v) => setManual({ ...manual, calories: v })} suffix={t('common.kcal')} />
            <Field label={t('metric.protein')} value={manual.protein} onChange={(v) => setManual({ ...manual, protein: v })} suffix={t('common.grams')} />
            <Field label={t('metric.fat')} value={manual.fat} onChange={(v) => setManual({ ...manual, fat: v })} suffix={t('common.grams')} />
            <Field label={t('metric.carbs')} value={manual.carbs} onChange={(v) => setManual({ ...manual, carbs: v })} suffix={t('common.grams')} />
          </div>
        )}
      </div>

      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}

      <button type="button" onClick={submit} disabled={!canSubmit} className="btn-primary mt-4 flex items-center justify-center gap-2">
        {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {t('common.add')}
      </button>
    </Sheet>
  );
}

function NutrientsSheet({ meal, onClose, onSave, t }) {
  const [values, setValues] = useState({
    calories: String(meal.base.calories),
    protein: String(meal.base.protein),
    fat: String(meal.base.fat),
    carbs: String(meal.base.carbs),
  });

  const checks = {
    calories: validateCalories(values.calories),
    protein: validateMacroGrams(values.protein),
    fat: validateMacroGrams(values.fat),
    carbs: validateMacroGrams(values.carbs),
  };
  const ok = Object.values(checks).every((check) => check.ok);

  return (
    <Sheet open onClose={onClose} title={t('meal.editNutrients')}>
      <div className="grid grid-cols-2 gap-2">
        {['calories', 'protein', 'fat', 'carbs'].map((key) => (
          <Field
            key={key}
            label={t(`metric.${key}`)}
            value={values[key]}
            onChange={(value) => setValues({ ...values, [key]: value })}
            suffix={key === 'calories' ? t('common.kcal') : t('common.grams')}
            error={checks[key].ok ? null : t(checks[key].error, checks[key].params)}
          />
        ))}
      </div>

      <p className="mt-3 text-[12px] leading-snug text-muted">{t('meal.manualWarning')}</p>

      <button
        type="button"
        disabled={!ok}
        onClick={() => {
          onSave({
            calories: Number(values.calories),
            protein: Number(values.protein),
            fat: Number(values.fat),
            carbs: Number(values.carbs),
          });
          haptic.success();
          onClose();
        }}
        className="btn-primary mt-4"
      >
        {t('common.save')}
      </button>
    </Sheet>
  );
}

function GramsSheet({ meal, onClose, onSave, t }) {
  const [grams, setGrams] = useState(String(meal.base.grams));
  const check = validateGrams(grams);

  return (
    <Sheet open onClose={onClose} title={t('meal.totalWeight')}>
      <Field value={grams} onChange={setGrams} suffix={t('common.grams')} autoFocus error={check.ok ? null : t(check.error, check.params)} />
      <button
        type="button"
        disabled={!check.ok}
        onClick={() => {
          onSave(check.value);
          haptic.success();
          onClose();
        }}
        className="btn-primary mt-4"
      >
        {t('common.save')}
      </button>
    </Sheet>
  );
}

function TimeSheet({ createdAt, onClose, onSave, t }) {
  const initial = new Date(createdAt);
  const [hours, setHours] = useState(initial.getHours());
  const [minutes, setMinutes] = useState(initial.getMinutes());

  const hourOptions = Array.from({ length: 24 }, (_, i) => ({ value: i, label: String(i).padStart(2, '0') }));
  const minuteOptions = Array.from({ length: 60 }, (_, i) => ({ value: i, label: String(i).padStart(2, '0') }));

  return (
    <Sheet open onClose={onClose} title={t('meal.changeTime')}>
      <p className="-mt-1 mb-3 text-[13px] text-muted">{t('meal.changeTimeHint')}</p>

      <div className="flex gap-3">
        <WheelPicker options={hourOptions} value={hours} onChange={setHours} className="flex-1" ariaLabel="Часы" />
        <WheelPicker options={minuteOptions} value={minutes} onChange={setMinutes} className="flex-1" ariaLabel="Минуты" />
      </div>

      <button
        type="button"
        onClick={() => {
          const next = new Date(createdAt);
          next.setHours(hours, minutes, 0, 0);
          onSave(next.toISOString());
          haptic.success();
          onClose();
        }}
        className="btn-primary mt-4"
      >
        {t('common.confirm')}
      </button>
    </Sheet>
  );
}

function formatDateTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}. ${time}`;
}
