/**
 * Профиль: подписка, редактируемый план, цель и все настройки анкеты.
 * Каждый параметр открывается нижней модалкой, как в оригинале.
 */

import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { ScreenHeader } from '../components/ScreenHeader.jsx';
import { Sheet } from '../components/Sheet.jsx';
import { OptionCard, Row, Field, EditableValue, Segmented } from '../components/Controls.jsx';
import { WheelPicker, DualWheel } from '../components/WheelPicker.jsx';
import { MACRO_TINTS } from './onboarding/FinishSteps.jsx';
import { SEX, ACTIVITY, calcAge, paceToDate, dateToPace } from '../lib/calc.js';
import { UNIT, heightOptions, weightOptions, formatHeight, formatWeight } from '../lib/units.js';
import { MONTHS, birthYears, formatDateShort } from '../lib/date.js';
import { LANGS } from '../lib/i18n.js';
import {
  validateCalories,
  validateMacroGrams,
  validateTargetWeight,
  validateTargetDate,
} from '../lib/validate.js';
import { useBackButton } from '../lib/tgHooks.js';
import { haptic, showPopup, showConfirm, showAlert } from '../lib/tg.js';

export function Profile({ onClose, onPaywall }) {
  const { state, dispatch, t, lang, units, profile, plan, subscription, reset } = useApp();
  const [sheet, setSheet] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useBackButton(onClose);

  const close = () => setSheet(null);
  const patchProfile = (values) => dispatch({ type: 'profile', patch: values });

  const recalc = async () => {
    haptic.success();
    dispatch({ type: 'recalcPlan' });
    await showPopup({
      title: t('popup.success'),
      message: t('popup.recalculated'),
      buttons: [{ id: 'ok', type: 'default', text: t('common.ok') }],
    });
  };

  const resetAll = async () => {
    setMenuOpen(false);
    const confirmed = await showConfirm(t('profile.resetConfirm'));
    if (confirmed) {
      reset();
      onClose();
    }
  };

  if (!profile || !plan) return null;

  const age = calcAge(profile.birthDate);

  /**
   * Отмена подписки.
   *
   * Доступ не отбираем сразу: оплаченный период человек уже купил и должен
   * им пользоваться до конца. Гасим только автопродление.
   */
  const cancelSubscription = async () => {
    const confirmed = await showConfirm(t('profile.cancelConfirm'));
    if (!confirmed) return;
    dispatch({ type: 'cancelSubscription' });
    haptic.success();
    await showAlert(t('profile.cancelDone', { date: formatDateLong(subscription.expiresAt) }));
  };

  return (
    <div className="min-h-full bg-bg pb-10">
      <ScreenHeader
        title={t('profile.title')}
        onClose={onClose}
        right={
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={t('profile.data')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-ink shadow-card
                       transition active:scale-90"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="5" r="1" />
              <circle cx="12" cy="12" r="1" />
              <circle cx="12" cy="19" r="1" />
            </svg>
          </button>
        }
      />

      <div className="space-y-3 px-4">
        <SubscriptionCard
          subscription={subscription}
          onPaywall={onPaywall}
          onCancel={cancelSubscription}
          t={t}
        />

        {/* ── Ваш план ─────────────────────────────────────── */}
        <section className="card p-4">
          <h2 className="text-[17px] font-bold text-ink">{t('profile.plan')}</h2>

          <div className="mt-3">
            <p className="flex items-center gap-1.5 text-[13px] text-muted">🔥 {t('metric.calories')}</p>
            <EditableValue
              value={<span className="text-[32px] font-bold leading-none text-ink">{plan.calories}</span>}
              onClick={() => setSheet('calories')}
              className="mt-1"
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {['protein', 'fat', 'carbs'].map((key) => {
              const tint = MACRO_TINTS[key];
              return (
                <div key={key} className={`rounded-xl2 p-3 ${tint.card}`}>
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${tint.badge}`}>
                    {t(`metric.${key}.short`)}
                  </span>
                  <p className="mt-2 text-[12px] text-muted">{t(`metric.${key}`)}</p>
                  <EditableValue
                    value={<span className="text-[17px] font-bold text-ink">{plan[key]}</span>}
                    onClick={() => setSheet(key)}
                  />
                </div>
              );
            })}
          </div>

          {state.planEdited && (
            <p className="mt-3 rounded-lg bg-bg px-3 py-2 text-[12px] leading-snug text-muted">
              План изменён вручную. Кнопка «{t('profile.recalc')}» вернёт расчётные значения.
            </p>
          )}
        </section>

        {/* ── Ваша цель ────────────────────────────────────── */}
        <section className="card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold text-ink">{t('profile.goal')}</h2>
            <button
              type="button"
              onClick={recalc}
              className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-bg transition active:scale-95"
            >
              {t('profile.recalc')}
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button type="button" onClick={() => setSheet('targetWeight')} className="flex-1 rounded-xl2 bg-bg p-3 text-left">
              <span className="block text-[12px] text-muted">{t('ob.pace.weight')}</span>
              <span className="mt-0.5 block text-[16px] font-bold text-ink">
                {formatWeight(profile.targetWeightKg, units)} ✏️
              </span>
            </button>

            <span className="text-muted">→</span>

            <button type="button" onClick={() => setSheet('targetDate')} className="flex-1 rounded-xl2 bg-bg p-3 text-left">
              <span className="block text-[12px] text-muted">{t('profile.toDate')}</span>
              <span className="mt-0.5 block text-[16px] font-bold text-ink">
                {formatDateShort(plan.targetDate)} ✏️
              </span>
            </button>
          </div>
        </section>

        {/* ── Параметры анкеты ─────────────────────────────── */}
        <section className="card overflow-hidden">
          <Row icon="⚧️" label={t('profile.sex')} value={t(`sex.${profile.sex}`)} onClick={() => setSheet('sex')} />
          <Row icon="📅" label={t('profile.age')} value={age} onClick={() => setSheet('birth')} />
          <Row icon="📏" label={t('profile.height')} value={formatHeight(profile.heightCm, units)} onClick={() => setSheet('height')} />
          <Row icon="⚖️" label={t('profile.weight')} value={formatWeight(profile.weightKg, units)} onClick={() => setSheet('weight')} />
          <Row icon="🥗" label={t('profile.diet')} value={t(`diet.${profile.diet}`)} onClick={() => setSheet('diet')} />
          <Row
            icon="🏃"
            label={t('profile.activity')}
            value={t(`activity.${profile.activity}.short`)}
            onClick={() => setSheet('activity')}
          />
        </section>

        <section className="card overflow-hidden">
          <Row label={t('profile.language')} value={t(`lang.${lang}`)} onClick={() => setSheet('lang')} />
          <Row
            label={t('profile.units')}
            value={t(units === UNIT.METRIC ? 'units.metric.short' : 'units.imperial.short')}
            onClick={() => setSheet('units')}
          />
        </section>
      </div>

      {/* ── Модалки ───────────────────────────────────────── */}
      {/* Каждая монтируется только пока открыта: так её внутреннее состояние
          всегда стартует с текущих значений плана, без ручного сброса. */}
      {sheet === 'calories' && (
        <PlanValueSheet
          onClose={close}
          title={t('metric.calories')}
          initial={plan.calories}
          suffix={t('common.kcal')}
          validate={validateCalories}
          onSave={(value) => dispatch({ type: 'planField', field: 'calories', value })}
          t={t}
          hint="Изменение калорий пересчитает БЖУ."
        />
      )}

      {['protein', 'fat', 'carbs'].map(
        (key) =>
          sheet === key && (
            <PlanValueSheet
              key={key}
              onClose={close}
              title={t(`metric.${key}`)}
              initial={plan[key]}
              suffix="г"
              validate={validateMacroGrams}
              onSave={(value) => dispatch({ type: 'planField', field: key, value })}
              t={t}
            />
          ),
      )}

      <Sheet open={sheet === 'sex'} onClose={close} title={t('profile.sex')}>
        <div className="space-y-2.5 pb-2">
          {[SEX.MALE, SEX.FEMALE, SEX.OTHER].map((value) => (
            <OptionCard
              key={value}
              title={t(`sex.${value}`)}
              selected={profile.sex === value}
              onClick={() => {
                patchProfile({ sex: value });
                close();
              }}
            />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'activity'} onClose={close} title={t('profile.activity')}>
        <div className="space-y-2.5 pb-2">
          {Object.values(ACTIVITY).map((value) => (
            <OptionCard
              key={value}
              title={t(`activity.${value}`)}
              description={t(`activity.${value}.desc`)}
              selected={profile.activity === value}
              onClick={() => {
                patchProfile({ activity: value });
                close();
              }}
            />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'diet'} onClose={close} title={t('profile.diet')}>
        <div className="space-y-2.5 pb-2">
          {['none', 'vegetarian', 'vegan', 'keto', 'paleo', 'lchf'].map((value) => (
            <OptionCard
              key={value}
              title={t(`diet.${value}`)}
              selected={profile.diet === value}
              onClick={() => {
                patchProfile({ diet: value });
                close();
              }}
            />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'lang'} onClose={close} title={t('profile.language')}>
        <div className="space-y-2.5 pb-2">
          {LANGS.map((value) => (
            <OptionCard
              key={value}
              title={t(`lang.${value}`)}
              selected={lang === value}
              onClick={() => {
                dispatch({ type: 'setting', key: 'lang', value });
                close();
              }}
            />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'units'} onClose={close} title={t('profile.units')}>
        <div className="space-y-2.5 pb-2">
          {[UNIT.METRIC, UNIT.IMPERIAL].map((value) => (
            <OptionCard
              key={value}
              title={t(value === UNIT.METRIC ? 'units.metric' : 'units.imperial')}
              description={t(value === UNIT.METRIC ? 'units.metric.short' : 'units.imperial.short')}
              selected={units === value}
              onClick={() => {
                dispatch({ type: 'setting', key: 'units', value });
                close();
              }}
            />
          ))}
        </div>
      </Sheet>

      {sheet === 'height' && (
        <WheelSheet
          onClose={close}
          title={t('profile.height')}
          options={heightOptions(units)}
          value={profile.heightCm}
          onSave={(value) => patchProfile({ heightCm: value })}
          t={t}
        />
      )}

      {sheet === 'weight' && (
        <WheelSheet
          onClose={close}
          title={t('profile.weight')}
          options={weightOptions(units)}
          value={profile.weightKg}
          onSave={(value) => patchProfile({ weightKg: value })}
          t={t}
        />
      )}

      {sheet === 'birth' && (
        <BirthSheet
          onClose={close}
          value={profile.birthDate}
          onSave={(value) => patchProfile({ birthDate: value })}
          t={t}
          lang={lang}
        />
      )}

      {(sheet === 'targetWeight' || sheet === 'targetDate') && (
        <TargetSheets
          sheet={sheet}
          onClose={close}
          profile={profile}
          plan={plan}
          patchProfile={patchProfile}
          t={t}
        />
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={t('profile.data')}>
        <div className="pb-2">
          <Row label={t('profile.support')} onClick={() => setMenuOpen(false)} />
          <Row label={t('profile.reset')} onClick={resetAll} danger />
        </div>
      </Sheet>
    </div>
  );
}

/**
 * Блок подписки. Три разных состояния, а не одно с подменой текста:
 *
 *   · нет подписки — что недоступно и кнопка оформления;
 *   · пробный период — сколько дней осталось, кнопка оформления остаётся;
 *   · оплачено — название тарифа, цена, дата окончания и отмена.
 *
 * В оплаченном состоянии кнопки «Оформить подписку» быть не должно: предлагать
 * купить то, что уже куплено, — верный способ получить случайный второй платёж.
 */
function SubscriptionCard({ subscription, onPaywall, onCancel, t }) {
  const paid = subscription.active && !subscription.isTrial;

  if (paid) {
    return (
      <section className="card p-4 text-center">
        <p className="text-[17px] font-bold text-ink">
          {t('profile.planName', { name: t(`pay.${subscription.planId ?? 'month'}`) })}
        </p>
        <p className="mt-1 text-[15px] text-muted">{formatPrice(subscription.price)}</p>
        <p className="mt-1 text-[13px] text-muted">
          {t('profile.activeUntil', { date: formatDateLong(subscription.expiresAt) })}
        </p>

        {/*
          После отмены кнопку убираем и говорим, что произошло. Иначе человек
          жмёт её второй раз, не понимая, сработало ли, — а подтверждение
          из системного диалога уже закрылось и ничего не напоминает.
        */}
        {subscription.autoRenew === false ? (
          <p className="mt-4 rounded-xl2 bg-fat-soft px-3 py-2.5 text-[13px] leading-snug text-muted">
            {t('profile.autoRenewOff')}
          </p>
        ) : (
          <button
            type="button"
            onClick={onCancel}
            className="mt-4 w-full rounded-full border border-danger py-3.5 text-[16px] font-semibold text-danger
                       transition active:scale-[.98]"
          >
            {t('profile.cancelSubscription')}
          </button>
        )}

        <button type="button" className="mt-3 text-[15px] font-medium text-ink">
          {t('profile.support')}
        </button>
      </section>
    );
  }

  return (
    <section className="card p-4 text-center">
      <span className="text-[34px]">{subscription.active ? '🎁' : '🔒'}</span>

      {subscription.active ? (
        <p className="mt-2 text-[15px] font-semibold text-ink">
          {t('profile.trialLeft', { n: subscription.daysLeft })}
        </p>
      ) : (
        <>
          <p className="mt-2 text-[15px] font-semibold leading-snug text-ink">{t('profile.subscribeTitle')}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Chip icon="📷" label={t('profile.chipPhoto')} />
            <Chip icon="✍️" label={t('profile.chipText')} />
          </div>
        </>
      )}

      <button type="button" onClick={onPaywall} className="btn-primary mt-4">
        {t('profile.subscribe')}
      </button>

      <button type="button" className="mt-3 text-[15px] font-medium text-ink">
        {t('profile.support')}
      </button>
    </section>
  );
}

/** «399,00 ₽» — запятая как десятичный разделитель, как принято в рублёвых ценах. */
function formatPrice(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return `${number.toFixed(2).replace('.', ',')} ₽`;
}

/** «9 сентября 2026 г.» — развёрнутая дата окончания подписки. */
function formatDateLong(date) {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return '—';
  const months = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
  ];
  return `${parsed.getDate()} ${months[parsed.getMonth()]} ${parsed.getFullYear()} г.`;
}

function Chip({ icon, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-3 py-1.5 text-[12px] font-medium text-danger">
      {icon} {label}
    </span>
  );
}

/**
 * Модалка с одним числовым полем — калории и отдельные макросы.
 *
 * Монтируется только на время показа (см. условный рендер в Profile), поэтому
 * состояние поля всегда начинается с актуального значения плана.
 */
function PlanValueSheet({ onClose, title, initial, suffix, validate, onSave, t, hint }) {
  const [value, setValue] = useState(String(initial ?? ''));
  const [showError, setShowError] = useState(false);
  const check = validate(value);

  const save = () => {
    if (!check.ok) {
      setShowError(true);
      haptic.error();
      return;
    }
    onSave(check.value);
    haptic.success();
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={title}>
      <Field
        value={value}
        onChange={setValue}
        suffix={suffix}
        autoFocus
        showError={showError}
        error={check.ok ? null : t(check.error, check.params)}
      />
      {hint && <p className="mt-2 text-[12px] text-muted">{hint}</p>}
      <button type="button" onClick={save} disabled={!check.ok} className="btn-primary mt-4">
        {t('common.save')}
      </button>
    </Sheet>
  );
}

/** Модалка с колесом — рост и вес. Значение применяется по «Подтвердить». */
function WheelSheet({ onClose, title, options, value, onSave, t }) {
  const [draft, setDraft] = useState(value);

  return (
    <Sheet open onClose={onClose} title={title}>
      <WheelPicker options={options} value={draft ?? value} onChange={setDraft} ariaLabel={title} />
      <button
        type="button"
        onClick={() => {
          onSave(draft ?? value);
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

function BirthSheet({ onClose, value, onSave, t, lang }) {
  const years = birthYears();
  const months = MONTHS[lang] ?? MONTHS.ru;
  const [draft, setDraft] = useState(() => value ?? new Date(years[20], 0, 1));

  const setPart = (part, next) => {
    const date = new Date(draft);
    if (part === 'month') date.setMonth(next);
    else date.setFullYear(next);
    date.setDate(1);
    setDraft(date);
  };

  return (
    <Sheet open onClose={onClose} title={t('ob.birth.title')}>
      <DualWheel
        left={{
          options: months.map((label, index) => ({ value: index, label })),
          value: draft.getMonth(),
          onChange: (next) => setPart('month', next),
        }}
        right={{
          options: years.map((year) => ({ value: year, label: String(year) })),
          value: draft.getFullYear(),
          onChange: (next) => setPart('year', next),
        }}
      />
      <button
        type="button"
        onClick={() => {
          onSave(draft);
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

/**
 * Цель: вес и дата связаны — правка одного пересчитывает другое,
 * как и на экране скорости в онбординге.
 */
function TargetSheets({ sheet, onClose, profile, plan, patchProfile, t }) {
  const [weight, setWeight] = useState(String(profile.targetWeightKg));
  const [date, setDate] = useState(() => toInputDate(plan.targetDate));

  const weightCheck = validateTargetWeight(weight, profile.weightKg);
  const dateCheck = validateTargetDate(fromInputDate(date));

  return (
    <>
      <Sheet open={sheet === 'targetWeight'} onClose={onClose} title={t('profile.targetWeight')}>
        <Field
          value={weight}
          onChange={setWeight}
          suffix="кг"
          autoFocus
          error={weightCheck.ok ? null : t(weightCheck.error, weightCheck.params)}
        />
        <button
          type="button"
          disabled={!weightCheck.ok}
          onClick={() => {
            patchProfile({
              targetWeightKg: weightCheck.value,
              targetDate: paceToDate({
                currentWeightKg: profile.weightKg,
                targetWeightKg: weightCheck.value,
                paceKgPerWeek: plan.paceKgPerWeek,
              }),
            });
            haptic.success();
            onClose();
          }}
          className="btn-primary mt-4"
        >
          {t('common.save')}
        </button>
      </Sheet>

      <Sheet open={sheet === 'targetDate'} onClose={onClose} title={t('profile.toDate')}>
        <input
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="w-full rounded-xl2 border border-hair bg-card px-4 py-3 text-[17px] font-semibold outline-none focus:border-accent"
        />
        {!dateCheck.ok && <p className="mt-1.5 text-[13px] text-danger">{t(dateCheck.error, dateCheck.params)}</p>}
        <button
          type="button"
          disabled={!dateCheck.ok}
          onClick={() => {
            patchProfile({
              targetDate: dateCheck.value,
              paceKgPerWeek: dateToPace({
                currentWeightKg: profile.weightKg,
                targetWeightKg: profile.targetWeightKg,
                targetDate: dateCheck.value,
              }),
            });
            haptic.success();
            onClose();
          }}
          className="btn-primary mt-4"
        >
          {t('common.save')}
        </button>
      </Sheet>
    </>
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
