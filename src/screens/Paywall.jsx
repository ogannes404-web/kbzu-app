/**
 * Экран подписки.
 *
 * Оплата не подключена: тарифы и кнопка настоящие по виду, но подписка включается
 * локальным флагом. Об этом честно написано на самом экране — иначе выходит
 * интерфейс, который делает вид, что списал деньги.
 */

import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { useMainButton, useBackButton } from '../lib/tgHooks.js';
import { MainButtonSpacer } from '../components/TgChrome.jsx';
import { useTheme } from '../lib/useTheme.js';
import { haptic, showAlert } from '../lib/tg.js';

const PLANS = [
  { id: 'year', days: 365, price: 2499, oldPrice: 4788, perMonth: 208.25, best: true },
  { id: 'quarter', days: 92, price: 999, oldPrice: 1197, perMonth: 333 },
  { id: 'month', days: 31, price: 399, perMonth: 399 },
];

export function Paywall({ onClose }) {
  const { t, dispatch } = useApp();
  const { scheme } = useTheme();
  const [selected, setSelected] = useState('year');

  useBackButton(onClose);

  const subscribe = async () => {
    const plan = PLANS.find((item) => item.id === selected);
    haptic.success();
    dispatch({ type: 'subscribe', plan: plan.id, planId: plan.id, days: plan.days, price: plan.price });
    await showAlert(`${t('pay.done')}. ${t('pay.mock')}`);
    onClose();
  };

  useMainButton({ text: t('pay.cta'), onClick: subscribe, scheme });

  const bullets = [
    { icon: '📷', text: t('pay.bullet1') },
    { icon: '🤖', text: t('pay.bullet2') },
    { icon: '🎯', text: t('pay.bullet3') },
  ];

  return (
    <div className="min-h-full bg-bg pb-6">
      <div className="flex justify-end px-4 pt-4">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-muted shadow-card
                     transition active:scale-90"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="px-5">
        <div className="text-center text-[56px] leading-none">🥑</div>
        <h1 className="mt-3 text-center text-[27px] font-bold text-ink">{t('pay.title')}</h1>

        <ul className="mt-5 space-y-2.5 rounded-card bg-accent-soft p-4">
          {bullets.map((bullet) => (
            <li key={bullet.text} className="flex items-center gap-2.5 text-[14px] font-medium text-ink">
              <span className="text-[18px]">{bullet.icon}</span>
              {bullet.text}
            </li>
          ))}
        </ul>

        <div className="mt-5 space-y-2.5">
          {PLANS.map((plan) => {
            const active = plan.id === selected;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  haptic.select();
                  setSelected(plan.id);
                }}
                aria-pressed={active}
                className={`flex w-full items-center gap-3 rounded-xl2 border-2 p-3.5 text-left transition
                  ${active ? 'border-accent bg-accent-soft' : 'border-hair bg-card'}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2
                    ${active ? 'border-accent bg-accent' : 'border-hair'}`}
                >
                  {active && (
                    <svg viewBox="0 0 24 24" className="h-3 w-3 text-white" fill="none" stroke="currentColor" strokeWidth="3.5">
                      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold text-ink">{t(`pay.${plan.id}`)}</span>
                    {plan.best && (
                      <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold uppercase text-[rgb(var(--c-accent-ink))]">
                        {t('pay.best')}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[13px]">
                    {plan.oldPrice && <s className="text-muted">{plan.oldPrice} ₽</s>}
                    <span className="font-semibold text-ink">{plan.price} ₽</span>
                  </span>
                </span>

                <span className="shrink-0 text-right text-[15px] font-bold text-ink">
                  {plan.perMonth}
                  <span className="block text-[11px] font-normal text-muted">{t('pay.perMonth')}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-center text-[12px] text-muted">{t('pay.note')}</p>

        <p className="mt-3 rounded-xl2 bg-fat-soft px-3 py-2.5 text-center text-[12px] leading-snug text-muted">
          {t('pay.mock')}
        </p>
      </div>

      <MainButtonSpacer />
    </div>
  );
}
