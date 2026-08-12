/**
 * Онбординг — последовательность из двенадцати шагов.
 *
 * Ответы копятся в черновике анкеты (state.draft) и применяются целиком в конце,
 * поэтому по стрелке «назад» ничего не теряется. Порядок шагов повторяет оригинал.
 */

import { useState, useCallback, useMemo } from 'react';
import { useApp } from '../../store/AppContext.jsx';
import { haptic } from '../../lib/tg.js';
import { GOAL_TYPE } from '../../lib/calc.js';
import { StepGender, StepBirth, StepHeight, StepWeight, StepActivity } from './BodySteps.jsx';
import { StepGoalType, StepTargetWeight, StepPace, StepDiet, StepGoal, StepPromise } from './GoalSteps.jsx';
import { StepCalculating, StepResult } from './FinishSteps.jsx';

/** Шаги до выбора цели — одинаковы при любом сценарии. */
const HEAD = [StepGender, StepBirth, StepHeight, StepWeight, StepActivity, StepGoalType];

/** Нужны только тем, кто меняет вес: у удержания нет ни целевого веса, ни срока. */
const WEIGHT_GOAL = [StepTargetWeight, StepPace];

const TAIL = [StepDiet, StepGoal, StepPromise, StepCalculating, StepResult];

export function Onboarding() {
  const { state, dispatch, t, lang, units } = useApp();
  const [index, setIndex] = useState(0);

  // Список шагов зависит от цели. Меняться он может только на шаге выбора цели,
  // а он входит в общее начало — поэтому текущий индекс при этом не сбивается.
  const STEPS = useMemo(
    () => (state.draft.goalType === GOAL_TYPE.MAINTAIN ? [...HEAD, ...TAIL] : [...HEAD, ...WEIGHT_GOAL, ...TAIL]),
    [state.draft.goalType],
  );

  const patch = useCallback((values) => dispatch({ type: 'draft', patch: values }), [dispatch]);
  const setUnits = useCallback((value) => dispatch({ type: 'setting', key: 'units', value }), [dispatch]);

  const next = useCallback(() => {
    haptic.light();
    setIndex((current) => Math.min(current + 1, STEPS.length - 1));
  }, [STEPS.length]);

  const back = useCallback(() => {
    haptic.light();
    setIndex((current) => Math.max(current - 1, 0));
  }, []);

  const finish = useCallback(() => {
    haptic.success();
    dispatch({ type: 'finishOnboarding' });
  }, [dispatch]);

  const Step = STEPS[index];

  const shell = {
    step: index + 1,
    total: STEPS.length,
    // На первом шаге назад некуда, а после расчёта возвращаться уже нельзя:
    // план построен, дальше правки идут через профиль.
    onBack: index === 0 || index >= STEPS.length - 2 ? null : back,
    onNext: next,
  };

  return (
    <Step
      shell={shell}
      draft={state.draft}
      patch={patch}
      t={t}
      lang={lang}
      units={units}
      setUnits={setUnits}
      onDone={index === STEPS.length - 1 ? finish : next}
    />
  );
}
