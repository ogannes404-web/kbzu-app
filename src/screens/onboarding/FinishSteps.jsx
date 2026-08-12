/** Финал онбординга: экран расчёта и готовый план. */

import { useEffect, useState } from 'react';
import { StepShell } from '../../components/StepShell.jsx';
import { Ring } from '../../components/Ring.jsx';
import { calcPlan, roundTo, GOAL_TYPE } from '../../lib/calc.js';
import { formatDateShort } from '../../lib/date.js';
import { haptic } from '../../lib/tg.js';

const CALC_STEPS = ['ob.calc.step.bmr', 'ob.calc.step.tdee', 'ob.calc.step.macros', 'ob.calc.step.plan'];
const DURATION_MS = 3200;

/**
 * Цвета макронутриентов заданы полными именами классов, а не собираются из кусков.
 * Tailwind ищет литералы в исходниках, и класс вида `bg-${tint}-soft` в сборку не попадёт.
 */
export const MACRO_TINTS = {
  protein: { card: 'bg-prot-soft', badge: 'bg-prot/15 text-prot', ring: 'rgb(var(--c-prot))' },
  fat: { card: 'bg-fat-soft', badge: 'bg-fat/15 text-fat', ring: 'rgb(var(--c-fat))' },
  carbs: { card: 'bg-carb-soft', badge: 'bg-carb/15 text-carb', ring: 'rgb(var(--c-carb))' },
};

/**
 * Экран расчёта.
 *
 * Расчёт сам по себе мгновенный — анимация нужна, чтобы показать, что именно
 * учитывается в плане. Кнопка остаётся выключенной, пока прогресс не дойдёт до конца,
 * ровно как в оригинале.
 */
export function StepCalculating({ shell, t, onDone }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();

    // Прогресс считаем от реального времени, а не накоплением кадров.
    // requestAnimationFrame здесь не годится: в свёрнутом WebView он замирает
    // полностью, и пользователь, вернувшись, застаёт вечные 0% и мёртвую кнопку.
    const interval = setInterval(() => {
      const next = Math.min(1, (Date.now() - startedAt) / DURATION_MS);
      setProgress(next);
      if (next >= 1) clearInterval(interval);
    }, 50);

    // Страховка: даже если таймеры throttled до предела, экран обязан открыться.
    const guard = setTimeout(() => {
      setProgress(1);
      clearInterval(interval);
    }, DURATION_MS + 500);

    return () => {
      clearInterval(interval);
      clearTimeout(guard);
    };
  }, []);

  // Вибрация — отдельным эффектом, чтобы не срабатывать на каждом тике таймера.
  useEffect(() => {
    if (progress >= 1) haptic.success();
  }, [progress >= 1]); // eslint-disable-line react-hooks/exhaustive-deps

  const stepIndex = Math.min(CALC_STEPS.length - 1, Math.floor(progress * CALC_STEPS.length));
  const percent = Math.round(progress * 100);
  const done = progress >= 1;

  return (
    <StepShell
      {...shell}
      emoji="💚"
      title={t('ob.calc.title')}
      subtitle={t('ob.calc.subtitle')}
      buttonText={t('common.continue')}
      buttonEnabled={done}
      buttonProgress={!done}
      onNext={onDone}
      onBack={null}
    >
      <div className="flex flex-col items-center">
        <Ring value={percent} goal={100} size={200} stroke={12}>
          <span className="text-[44px] font-bold text-accent">
            {percent}
            <span className="align-super text-[20px]">%</span>
          </span>
        </Ring>

        <p className="mt-8 min-h-[2.5rem] text-center text-[14px] text-muted transition-opacity">
          {t(CALC_STEPS[stepIndex])}
        </p>
      </div>
    </StepShell>
  );
}

/** Готовый план: сколько сбросим, к какой дате и что есть каждый день. */
export function StepResult({ shell, draft, t, onDone }) {
  const plan = calcPlan(draft, new Date());
  const delta = Math.abs(roundTo(draft.weightKg - draft.targetWeightKg, 1));
  const maintain = plan.goalType === GOAL_TYPE.MAINTAIN;
  const isGain = !maintain && draft.targetWeightKg > draft.weightKg;

  const macros = [
    { key: 'protein', label: t('metric.protein'), short: t('metric.protein.short'), value: plan.protein },
    { key: 'fat', label: t('metric.fat'), short: t('metric.fat.short'), value: plan.fat },
    { key: 'carbs', label: t('metric.carbs'), short: t('metric.carbs.short'), value: plan.carbs },
  ];

  return (
    <StepShell {...shell} title={t('ob.result.title')} buttonText={t('common.continue')} onNext={onDone} onBack={null}>
      <div className="rounded-card border-2 border-accent/40 bg-accent-soft p-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent/15 text-[34px]">
          🎯
        </div>

        <p className="mt-3 text-center text-[13px] text-muted">
          {t(maintain ? 'ob.result.willMaintain' : isGain ? 'ob.result.willGain' : 'ob.result.willLose')}
        </p>

        {/* При удержании веса ни разницы, ни срока нет — показываем текущий вес. */}
        <p className="mt-1 flex items-center justify-center gap-2 text-[22px] font-bold text-ink">
          {maintain ? (
            <span>{roundTo(draft.weightKg, 1)} кг</span>
          ) : (
            <>
              <span>{delta} кг</span>
              <span className="text-accent">→</span>
              <span>{formatDateShort(plan.targetDate)}</span>
            </>
          )}
        </p>

        <p className="mt-4 text-center text-[14px] font-semibold text-ink">{t('ob.result.recommendations')}</p>

        <div className="mt-2 rounded-xl2 bg-card/70 py-4 text-center">
          <p className="text-[13px] text-muted">🔥 {t('metric.calories')}</p>
          <p className="mt-0.5 text-[34px] font-bold leading-none text-ink">{plan.calories}</p>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {macros.map((macro) => {
            const tint = MACRO_TINTS[macro.key];
            return (
              <div key={macro.key} className={`rounded-xl2 p-3 ${tint.card}`}>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${tint.badge}`}
                >
                  {macro.short}
                </span>
                <p className="mt-2 text-[12px] text-muted">{macro.label}</p>
                <p className="text-[17px] font-bold text-ink">{macro.value} г</p>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-4 text-center text-[12px] leading-snug text-muted">
        Расчёт по формуле Миффлина—Сан Жеора: базовый обмен {plan.bmr} ккал, с учётом активности {plan.tdee} ккал
        {maintain
          ? '. Норма равна расходу — вес останется на месте.'
          : `, ${plan.dailyDeficit >= 0 ? 'дефицит' : 'профицит'} ${Math.abs(plan.dailyDeficit)} ккал в день.`}
      </p>
    </StepShell>
  );
}
