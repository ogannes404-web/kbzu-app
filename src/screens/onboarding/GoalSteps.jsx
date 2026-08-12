/**
 * Шаги про цель: желаемый вес, скорость, диета, мотивация и экран-обещание.
 *
 * Ключевой здесь — StepPace: вес, дата и скорость связаны между собой,
 * и правка любого поля пересчитывает остальные.
 */

import { useState } from 'react';
import { StepShell } from '../../components/StepShell.jsx';
import { OptionCard, Segmented, Field } from '../../components/Controls.jsx';
import { WheelPicker } from '../../components/WheelPicker.jsx';
import { Sheet } from '../../components/Sheet.jsx';
import { UNIT, weightOptions, formatWeight } from '../../lib/units.js';
import { formatDateShort } from '../../lib/date.js';
import { paceToDate, dateToPace, daysBetween, LIMITS, roundTo, GOAL_TYPE } from '../../lib/calc.js';
import { validateTargetWeight, validateTargetDate } from '../../lib/validate.js';

/**
 * Главная цель: сбросить, набрать или удержать вес.
 *
 * Удержание — не «сбросить ноль», а отдельный режим: целевого веса и срока нет,
 * поэтому следующие два шага для него пропускаются (см. Onboarding).
 */
export function StepGoalType({ shell, draft, patch, t }) {
  const options = [
    { value: GOAL_TYPE.LOSE, icon: '📉' },
    { value: GOAL_TYPE.MAINTAIN, icon: '⚖️' },
    { value: GOAL_TYPE.GAIN, icon: '📈' },
  ];

  const choose = (value) => {
    // Для удержания целевой вес равен текущему — иначе на экране результата
    // покажется бессмысленная разница в ноль килограммов к какой-то дате.
    patch(value === GOAL_TYPE.MAINTAIN
      ? { goalType: value, targetWeightKg: draft.weightKg, targetDate: null }
      : { goalType: value });
  };

  return (
    <StepShell
      {...shell}
      emoji="🎯"
      title={t('goalType.title')}
      subtitle={t('goalType.subtitle')}
      buttonText={t('common.continue')}
      buttonEnabled={Boolean(draft.goalType)}
    >
      <div className="space-y-2.5">
        {options.map((option) => (
          <OptionCard
            key={option.value}
            icon={option.icon}
            title={t(`goalType.${option.value}`)}
            description={t(`goalType.${option.value}.desc`)}
            selected={draft.goalType === option.value}
            onClick={() => choose(option.value)}
          />
        ))}
      </div>
    </StepShell>
  );
}

export function StepTargetWeight({ shell, draft, patch, t, units, setUnits }) {
  const options = weightOptions(units);
  const check = validateTargetWeight(draft.targetWeightKg, draft.weightKg);

  return (
    <StepShell
      {...shell}
      emoji="🏆"
      title={t('ob.target.title')}
      subtitle={t('ob.target.subtitle')}
      buttonText={t('common.continue')}
      buttonEnabled={check.ok}
    >
      <Segmented
        className="mb-5"
        value={units}
        onChange={setUnits}
        options={[
          { value: UNIT.METRIC, label: t('units.metric') },
          { value: UNIT.IMPERIAL, label: t('units.imperial') },
        ]}
      />
      <WheelPicker
        options={options}
        value={draft.targetWeightKg}
        onChange={(value) => patch({ targetWeightKg: value })}
        ariaLabel={t('ob.target.title')}
      />
      {!check.ok && <p className="mt-3 text-center text-[13px] text-danger">{t(check.error, check.params)}</p>}
    </StepShell>
  );
}

/**
 * Скорость достижения цели.
 *
 * Три взаимосвязанных величины: целевой вес, дата и темп в кг/неделю.
 * Двигаем слайдер — пересчитывается дата. Меняем дату — пересчитывается темп.
 * Меняем вес — пересчитывается дата при сохранённом темпе.
 */
export function StepPace({ shell, draft, patch, t, units }) {
  const [editing, setEditing] = useState(null);
  const [weightInput, setWeightInput] = useState(String(draft.targetWeightKg ?? ''));
  const [dateInput, setDateInput] = useState(() => toInputDate(draft.targetDate ?? paceToDate({
    currentWeightKg: draft.weightKg,
    targetWeightKg: draft.targetWeightKg,
    paceKgPerWeek: draft.paceKgPerWeek,
  })));

  const targetDate = draft.targetDate ?? paceToDate({
    currentWeightKg: draft.weightKg,
    targetWeightKg: draft.targetWeightKg,
    paceKgPerWeek: draft.paceKgPerWeek,
  });

  const isGain = draft.targetWeightKg > draft.weightKg;

  const setPace = (pace) => {
    patch({
      paceKgPerWeek: pace,
      targetDate: paceToDate({
        currentWeightKg: draft.weightKg,
        targetWeightKg: draft.targetWeightKg,
        paceKgPerWeek: pace,
      }),
    });
  };

  const weightCheck = validateTargetWeight(weightInput, draft.weightKg);
  const dateCheck = validateTargetDate(fromInputDate(dateInput));

  const applyWeight = () => {
    if (!weightCheck.ok) return;
    patch({
      targetWeightKg: weightCheck.value,
      targetDate: paceToDate({
        currentWeightKg: draft.weightKg,
        targetWeightKg: weightCheck.value,
        paceKgPerWeek: draft.paceKgPerWeek,
      }),
    });
    setEditing(null);
  };

  const applyDate = () => {
    if (!dateCheck.ok) return;
    patch({
      targetDate: dateCheck.value,
      paceKgPerWeek: dateToPace({
        currentWeightKg: draft.weightKg,
        targetWeightKg: draft.targetWeightKg,
        targetDate: dateCheck.value,
      }),
    });
    setEditing(null);
  };

  const pace = draft.paceKgPerWeek ?? 0.4;
  const marks = [
    { value: LIMITS.paceKgPerWeek.min, icon: '🐌', label: t('ob.pace.slow') },
    { value: 0.4, icon: '📍', label: t('ob.pace.recommended') },
    { value: LIMITS.paceKgPerWeek.max, icon: '🥵', label: t('ob.pace.risky') },
  ];

  return (
    <StepShell {...shell} title={t('ob.pace.title')} buttonText={t('common.continue')}>
      <div className="mb-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            setWeightInput(String(draft.targetWeightKg));
            setEditing('weight');
          }}
          className="card px-4 py-3 text-left"
        >
          <span className="block text-[13px] text-muted">{t('ob.pace.weight')}</span>
          <span className="mt-0.5 block text-[17px] font-bold text-ink">
            {formatWeight(draft.targetWeightKg, units)} ✏️
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setDateInput(toInputDate(targetDate));
            setEditing('date');
          }}
          className="card px-4 py-3 text-left"
        >
          <span className="block text-[13px] text-muted">{t('ob.pace.date')}</span>
          <span className="mt-0.5 block text-[17px] font-bold text-ink">{formatDateShort(targetDate)} ✏️</span>
        </button>
      </div>

      <p className="text-center text-[13px] text-muted">
        {isGain ? t('ob.pace.captionGain') : t('ob.pace.caption')}
      </p>
      <p className="mt-1 text-center text-[30px] font-bold text-ink">{roundTo(pace, 1)} кг</p>

      <div className="mt-6 flex items-end justify-between px-1">
        {marks.map((mark) => (
          <span key={mark.value} className="text-[30px] leading-none">{mark.icon}</span>
        ))}
      </div>

      <input
        type="range"
        min={LIMITS.paceKgPerWeek.min}
        max={LIMITS.paceKgPerWeek.max}
        step={0.1}
        value={pace}
        onChange={(event) => setPace(Number(event.target.value))}
        aria-label={t('ob.pace.caption')}
        className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-hair accent-accent
                   [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none
                   [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-card
                   [&::-webkit-slider-thumb]:shadow-card [&::-webkit-slider-thumb]:border-2
                   [&::-webkit-slider-thumb]:border-accent"
        style={{
          background: `linear-gradient(to right, rgb(var(--c-accent)) ${
            ((pace - LIMITS.paceKgPerWeek.min) / (LIMITS.paceKgPerWeek.max - LIMITS.paceKgPerWeek.min)) * 100
          }%, rgb(var(--c-hair)) 0%)`,
        }}
      />

      <div className="mt-2 grid grid-cols-3 gap-2">
        {marks.map((mark) => (
          <div key={mark.value} className="text-center">
            <span className="block text-[14px] font-bold text-ink">{mark.value} кг</span>
            <span className="mt-0.5 block text-[11px] leading-tight text-muted">{mark.label}</span>
          </div>
        ))}
      </div>

      <p className="mt-5 text-center text-[13px] text-muted">
        {daysBetween(new Date(), targetDate)} дн. до цели
      </p>

      <Sheet open={editing === 'weight'} onClose={() => setEditing(null)} title={t('ob.pace.weight')}>
        <Field
          value={weightInput}
          onChange={setWeightInput}
          suffix="кг"
          autoFocus
          error={weightCheck.ok ? null : t(weightCheck.error, weightCheck.params)}
        />
        <button type="button" onClick={applyWeight} disabled={!weightCheck.ok} className="btn-primary mt-4">
          {t('common.confirm')}
        </button>
      </Sheet>

      <Sheet open={editing === 'date'} onClose={() => setEditing(null)} title={t('ob.pace.date')}>
        <input
          type="date"
          value={dateInput}
          onChange={(event) => setDateInput(event.target.value)}
          className="w-full rounded-xl2 border border-hair bg-card px-4 py-3 text-[17px] font-semibold outline-none
                     focus:border-accent"
        />
        {!dateCheck.ok && <p className="mt-1.5 text-[13px] text-danger">{t(dateCheck.error, dateCheck.params)}</p>}
        <button type="button" onClick={applyDate} disabled={!dateCheck.ok} className="btn-primary mt-4">
          {t('common.confirm')}
        </button>
      </Sheet>
    </StepShell>
  );
}

export function StepDiet({ shell, draft, patch, t }) {
  const diets = [
    { value: 'none', icon: '🍽️' },
    { value: 'vegetarian', icon: '🥗' },
    { value: 'vegan', icon: '🥬' },
    { value: 'keto', icon: '🥑' },
    { value: 'paleo', icon: '🍖' },
    { value: 'lchf', icon: '🥓' },
  ];

  return (
    <StepShell {...shell} title={t('ob.diet.title')} buttonText={t('common.continue')} buttonEnabled={Boolean(draft.diet)}>
      <div className="space-y-2.5">
        {diets.map((diet) => (
          <OptionCard
            key={diet.value}
            icon={diet.icon}
            title={t(`diet.${diet.value}`)}
            selected={draft.diet === diet.value}
            onClick={() => patch({ diet: diet.value })}
          />
        ))}
      </div>
    </StepShell>
  );
}

export function StepGoal({ shell, draft, patch, t }) {
  const goals = [
    { value: 'healthy', icon: '🥦' },
    { value: 'energy', icon: '⚡' },
    { value: 'motivated', icon: '🏃' },
    { value: 'confidence', icon: '💪' },
  ];

  return (
    <StepShell
      {...shell}
      title={t('ob.goal.title')}
      subtitle={t('ob.goal.subtitle')}
      buttonText={t('common.continue')}
      buttonEnabled={Boolean(draft.goal)}
    >
      <div className="space-y-2.5">
        {goals.map((goal) => (
          <OptionCard
            key={goal.value}
            icon={goal.icon}
            title={t(`goal.${goal.value}`)}
            selected={draft.goal === goal.value}
            onClick={() => patch({ goal: goal.value })}
          />
        ))}
      </div>
    </StepShell>
  );
}

/** Экран-обещание с графиком — мотивационный, без ввода данных. */
export function StepPromise({ shell, draft, t }) {
  const delta = Math.abs(roundTo(draft.weightKg - draft.targetWeightKg, 1));
  const maintain = draft.goalType === GOAL_TYPE.MAINTAIN;
  const isGain = !maintain && draft.targetWeightKg > draft.weightKg;

  const titleKey = maintain
    ? 'ob.promise.titleMaintain'
    : isGain
      ? 'ob.promise.titleGain'
      : 'ob.promise.title';

  const textKey = maintain ? 'ob.promise.textMaintain' : isGain ? 'ob.promise.textGain' : 'ob.promise.text';

  return (
    <StepShell {...shell} title={t(titleKey, { n: delta })} buttonText={t('common.continue')}>
      <div className="card overflow-hidden p-4">
        <ProgressCurve flat={maintain} />
      </div>
      <p className="mt-4 text-[14px] leading-snug text-muted">{t(textKey)}</p>
    </StepShell>
  );
}

/**
 * Кривая «сначала медленно, потом быстрее» — рисуется, а не берётся картинкой.
 * При удержании веса линия ровная: обещать снижение там было бы враньём.
 */
function ProgressCurve({ flat = false }) {
  const width = 300;
  const height = 150;
  const points = Array.from({ length: 40 }, (_, i) => {
    const x = i / 39;
    // Пологое начало и ускорение к концу; для удержания — горизонталь.
    const y = flat ? 0.45 : x ** 2.2;
    return [x * width, height - y * (height - 20) - 10];
  });
  const path = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${path} L${width},${height} L0,${height} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full" aria-hidden>
      <defs>
        <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(var(--c-accent))" stopOpacity="0.28" />
          <stop offset="100%" stopColor="rgb(var(--c-accent))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#curveFill)" />
      <path d={path} fill="none" stroke="rgb(var(--c-accent))" strokeWidth="3" strokeLinecap="round" />
      <line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke="rgb(var(--c-hair))" strokeWidth="2" />
    </svg>
  );
}

function toInputDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fromInputDate(value) {
  if (!value) return new Date(NaN);
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}
