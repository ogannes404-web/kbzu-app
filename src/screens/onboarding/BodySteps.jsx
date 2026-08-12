/**
 * Шаги анкеты про тело: пол, дата рождения, рост, вес, активность.
 * Каждый шаг сам решает, можно ли идти дальше, и блокирует кнопку, пока нельзя.
 */

import { useEffect } from 'react';
import { StepShell } from '../../components/StepShell.jsx';
import { OptionCard, Segmented } from '../../components/Controls.jsx';
import { WheelPicker, DualWheel } from '../../components/WheelPicker.jsx';
import { SEX, ACTIVITY } from '../../lib/calc.js';
import { UNIT, heightOptions, weightOptions } from '../../lib/units.js';
import { MONTHS, birthYears } from '../../lib/date.js';
import { validateBirthDate, validateHeight, validateWeight } from '../../lib/validate.js';

export function StepGender({ shell, draft, patch, t }) {
  const options = [
    { value: SEX.MALE, icon: '♂️', label: t('sex.male') },
    { value: SEX.FEMALE, icon: '♀️', label: t('sex.female') },
    { value: SEX.OTHER, icon: '⚧️', label: t('sex.other') },
  ];

  return (
    <StepShell
      {...shell}
      title={t('ob.gender.title')}
      subtitle={t('ob.gender.subtitle')}
      buttonText={t('common.continue')}
      buttonEnabled={Boolean(draft.sex)}
    >
      <div className="space-y-2.5">
        {options.map((option) => (
          <OptionCard
            key={option.value}
            icon={option.icon}
            title={option.label}
            selected={draft.sex === option.value}
            onClick={() => patch({ sex: option.value })}
          />
        ))}
      </div>
    </StepShell>
  );
}

export function StepBirth({ shell, draft, patch, t, lang }) {
  const years = birthYears();
  const months = MONTHS[lang] ?? MONTHS.ru;

  // Пока дата не выбрана, показываем середину диапазона — так колесо не стоит
  // на «сегодня минус 14 лет», куда почти никто не попадает.
  const fallback = new Date(years[Math.floor(years.length / 3)], 7, 1);
  const current = draft.birthDate ?? fallback;
  const check = validateBirthDate(current);

  // Показанное на колесе значение сразу кладём в анкету. Иначе получается
  // ловушка: пользователь видит дату, кнопка активна, он жмёт «Продолжить» —
  // и уходит дальше с пустой датой рождения и нулевым возрастом в профиле.
  useEffect(() => {
    if (!draft.birthDate) patch({ birthDate: fallback });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPart = (part, value) => {
    const next = new Date(current);
    if (part === 'month') next.setMonth(value);
    else next.setFullYear(value);
    next.setDate(1);
    patch({ birthDate: next });
  };

  return (
    <StepShell
      {...shell}
      emoji="📅"
      title={t('ob.birth.title')}
      subtitle={t('ob.birth.subtitle')}
      buttonText={t('common.continue')}
      buttonEnabled={check.ok}
    >
      <DualWheel
        left={{
          options: months.map((label, index) => ({ value: index, label })),
          value: current.getMonth(),
          onChange: (value) => setPart('month', value),
          ariaLabel: t('ob.birth.title'),
        }}
        right={{
          options: years.map((year) => ({ value: year, label: String(year) })),
          value: current.getFullYear(),
          onChange: (value) => setPart('year', value),
          ariaLabel: t('ob.birth.title'),
        }}
      />
      {!check.ok && <p className="mt-3 text-center text-[13px] text-danger">{t(check.error, check.params)}</p>}
    </StepShell>
  );
}

export function StepHeight({ shell, draft, patch, t, units, setUnits }) {
  const options = heightOptions(units);
  const check = validateHeight(draft.heightCm);

  return (
    <StepShell
      {...shell}
      emoji="📏"
      title={t('ob.height.title')}
      subtitle={t('ob.height.subtitle')}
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
        value={nearestValue(options, draft.heightCm)}
        onChange={(value) => patch({ heightCm: value })}
        ariaLabel={t('ob.height.title')}
      />
    </StepShell>
  );
}

export function StepWeight({ shell, draft, patch, t, units, setUnits }) {
  const options = weightOptions(units);
  const check = validateWeight(draft.weightKg);

  return (
    <StepShell
      {...shell}
      emoji="⚖️"
      title={t('ob.weight.title')}
      subtitle={t('ob.weight.subtitle')}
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
        value={nearestValue(options, draft.weightKg)}
        onChange={(value) => patch({ weightKg: value, targetWeightKg: draft.targetWeightKg ?? value })}
        ariaLabel={t('ob.weight.title')}
      />
    </StepShell>
  );
}

export function StepActivity({ shell, draft, patch, t }) {
  const levels = [
    { value: ACTIVITY.MINIMAL, icon: '🧘' },
    { value: ACTIVITY.LIGHT, icon: '🚶' },
    { value: ACTIVITY.MEDIUM, icon: '🏃' },
    { value: ACTIVITY.HIGH, icon: '🏋️' },
    { value: ACTIVITY.VERY_HIGH, icon: '🔥' },
  ];

  return (
    <StepShell
      {...shell}
      title={t('ob.activity.title')}
      subtitle={t('ob.activity.subtitle')}
      buttonText={t('common.continue')}
      buttonEnabled={Boolean(draft.activity)}
    >
      <div className="space-y-2.5">
        {levels.map((level) => (
          <OptionCard
            key={level.value}
            icon={level.icon}
            title={t(`activity.${level.value}`)}
            description={t(`activity.${level.value}.desc`)}
            selected={draft.activity === level.value}
            onClick={() => patch({ activity: level.value })}
          />
        ))}
      </div>
    </StepShell>
  );
}

/**
 * Ближайшее доступное значение колеса.
 *
 * При переключении систем измерения точное значение может отсутствовать в списке
 * (после округления в фунты соседние килограммы схлопываются), и колесо
 * оказалось бы без выделенной строки.
 */
function nearestValue(options, value) {
  if (options.some((option) => option.value === value)) return value;
  let best = options[0]?.value;
  let bestDistance = Infinity;
  for (const option of options) {
    const distance = Math.abs(option.value - value);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = option.value;
    }
  }
  return best;
}
