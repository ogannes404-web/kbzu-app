/**
 * Единое состояние приложения.
 *
 * Всё, что переживает перезагрузку, лежит здесь и синхронно пишется в localStorage
 * (+ зеркалится в Telegram.CloudStorage). Компоненты не трогают хранилище напрямую —
 * только через действия отсюда, иначе рассинхрон неизбежен.
 */

import { createContext, useContext, useEffect, useMemo, useReducer, useCallback } from 'react';
import { calcPlan, calcMacros, startOfDay } from '../lib/calc.js';
import { dayKey } from '../lib/date.js';
import { loadState, saveState, clearState } from '../lib/storage.js';
import { translate, detectLang } from '../lib/i18n.js';
import { UNIT } from '../lib/units.js';
import { getTelegramUser } from '../lib/tg.js';

const TRIAL_DAYS = 3;

const AppContext = createContext(null);

function initialState() {
  const user = getTelegramUser();
  return {
    version: 1,
    onboardingDone: false,
    /** Черновик анкеты: заполняется по шагам, применяется целиком в конце. */
    draft: {
      sex: null,
      birthDate: null,
      heightCm: 175,
      weightKg: 70,
      targetWeightKg: 65,
      activity: null,
      goalType: null,
      diet: 'none',
      goal: null,
      targetDate: null,
      paceKgPerWeek: 0.4,
    },
    profile: null,
    plan: null,
    /** true — калории/БЖУ правил человек руками, пересчёт их затрёт. */
    planEdited: false,
    settings: {
      lang: detectLang(user.languageCode),
      units: UNIT.METRIC,
    },
    subscription: {
      trialStartedAt: null,
      expiresAt: null,
      plan: null,
    },
    diary: {},
    /**
     * Журнал замеров веса: [{ date: 'YYYY-MM-DD', kg }].
     * Профиль хранит только текущий вес, а для графика динамики нужна история —
     * поэтому каждое изменение веса дописывается сюда.
     */
    weightLog: [],
    updatedAt: null,
  };
}

/**
 * Дописывает замер веса, заменяя предыдущий за тот же день.
 * Иначе десять правок подряд превратятся в десять точек на одной вертикали.
 */
function logWeight(log, kg, date = new Date()) {
  const value = Number(kg);
  if (!Number.isFinite(value) || value <= 0) return log ?? [];
  const key = dayKey(date);
  const rest = (log ?? []).filter((point) => point?.date !== key);
  return [...rest, { date: key, kg: value }].sort((a, b) => a.date.localeCompare(b.date));
}

function reducer(state, action) {
  switch (action.type) {
    case 'hydrate':
      // Мержим с начальным состоянием: у старых сохранений могут отсутствовать поля,
      // добавленные в новых версиях приложения.
      return { ...initialState(), ...action.state, settings: { ...initialState().settings, ...action.state?.settings } };

    case 'draft':
      return { ...state, draft: { ...state.draft, ...action.patch } };

    case 'finishOnboarding': {
      const profile = { ...state.draft };
      const plan = calcPlan(profile, action.today ?? new Date());
      const now = new Date();
      return {
        ...state,
        onboardingDone: true,
        profile,
        plan,
        planEdited: false,
        subscription: {
          ...state.subscription,
          trialStartedAt: state.subscription.trialStartedAt ?? now,
          expiresAt: state.subscription.expiresAt ?? addDaysDate(now, TRIAL_DAYS),
          plan: state.subscription.plan ?? 'trial',
        },
        weightLog: logWeight(state.weightLog, profile.weightKg, now),
      };
    }

    case 'profile': {
      const profile = { ...state.profile, ...action.patch };
      // Правки анкеты меняют план только если человек не редактировал его вручную.
      const plan = state.planEdited ? state.plan : calcPlan(profile, action.today ?? new Date());
      const weightChanged = action.patch?.weightKg !== undefined && action.patch.weightKg !== state.profile?.weightKg;
      return {
        ...state,
        profile,
        plan,
        weightLog: weightChanged ? logWeight(state.weightLog, profile.weightKg) : state.weightLog,
      };
    }

    case 'recalcPlan':
      return {
        ...state,
        plan: calcPlan(state.profile, action.today ?? new Date()),
        planEdited: false,
      };

    case 'planField': {
      const plan = { ...state.plan, [action.field]: action.value };
      // При правке калорий пересобираем БЖУ, иначе цифры перестают сходиться.
      if (action.field === 'calories') {
        Object.assign(plan, calcMacros({ calories: action.value, weightKg: state.profile?.weightKg }));
      }
      return { ...state, plan, planEdited: true };
    }

    case 'addEntries': {
      const key = dayKey(action.date);
      const existing = state.diary[key] ?? [];
      return { ...state, diary: { ...state.diary, [key]: [...existing, ...action.entries] } };
    }

    case 'updateEntry': {
      const key = dayKey(action.date);
      const existing = state.diary[key] ?? [];
      return {
        ...state,
        diary: {
          ...state.diary,
          [key]: existing.map((entry) => (entry.id === action.id ? { ...entry, ...action.patch } : entry)),
        },
      };
    }

    case 'removeEntry': {
      const key = dayKey(action.date);
      const existing = state.diary[key] ?? [];
      return { ...state, diary: { ...state.diary, [key]: existing.filter((entry) => entry.id !== action.id) } };
    }

    case 'setting':
      return { ...state, settings: { ...state.settings, [action.key]: action.value } };

    case 'subscribe': {
      const now = new Date();
      return {
        ...state,
        subscription: {
          trialStartedAt: state.subscription.trialStartedAt,
          plan: action.plan,
          planId: action.planId ?? action.plan,
          price: action.price ?? null,
          autoRenew: true,
          expiresAt: addDaysDate(now, action.days),
        },
      };
    }

    /**
     * Отмена подписки гасит только автопродление.
     *
     * Оплаченный период не трогаем: человек за него заплатил и пользуется им
     * до конца срока. Отбирать доступ в момент отмены — это отбирать оплаченное.
     */
    case 'cancelSubscription':
      return { ...state, subscription: { ...state.subscription, autoRenew: false } };

    case 'reset':
      return initialState();

    default:
      return state;
  }
}

function addDaysDate(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, initialState);

  // Первичная загрузка: localStorage мгновенно, облако — как ответит.
  useEffect(() => {
    let cancelled = false;
    loadState().then((saved) => {
      if (!cancelled && saved) dispatch({ type: 'hydrate', state: saved });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Автосохранение любого изменения. Пустое начальное состояние не пишем,
  // иначе первый рендер затрёт то, что ещё грузится из облака.
  useEffect(() => {
    if (state.onboardingDone || state.profile) saveState(state);
  }, [state]);

  const t = useCallback(
    (key, params) => translate(state.settings.lang, key, params),
    [state.settings.lang],
  );

  const value = useMemo(() => {
    const subscription = state.subscription ?? {};
    const expiresAt = subscription.expiresAt ? startOfDay(subscription.expiresAt) : null;
    const today = startOfDay(new Date());
    const active = Boolean(expiresAt && today && expiresAt >= today);
    const daysLeft = active ? Math.ceil((expiresAt - today) / 86_400_000) : 0;

    return {
      state,
      dispatch,
      t,
      lang: state.settings.lang,
      units: state.settings.units,
      profile: state.profile,
      plan: state.plan,
      subscription: {
        ...subscription,
        active,
        daysLeft,
        isTrial: subscription.plan === 'trial',
        autoRenew: subscription.autoRenew !== false,
      },
      entriesFor: (date) => state.diary[dayKey(date)] ?? [],
      hasEntries: (date) => (state.diary[dayKey(date)] ?? []).length > 0,
      reset: () => {
        clearState();
        dispatch({ type: 'reset' });
      },
    };
  }, [state, t]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp вызван вне AppProvider');
  return context;
}
