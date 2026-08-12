/**
 * Общий каркас экрана онбординга: полоса прогресса, стрелка «назад»,
 * заголовок с подзаголовком и главная кнопка внизу.
 *
 * Ровно как в оригинале: прогресс сверху, «‹» слева от него, крупный заголовок,
 * серый пояснительный текст, содержимое, кнопка «Продолжить».
 */

import { useMainButton, useBackButton } from '../lib/tgHooks.js';
import { MainButtonSpacer } from './TgChrome.jsx';
import { useTheme } from '../lib/useTheme.js';

export function StepShell({
  step,
  total,
  onBack,
  title,
  subtitle,
  emoji,
  children,
  buttonText,
  buttonEnabled = true,
  buttonProgress = false,
  onNext,
  contentClassName = '',
}) {
  const { scheme } = useTheme();

  useBackButton(onBack ?? null);
  useMainButton({
    text: buttonText,
    enabled: buttonEnabled,
    progress: buttonProgress,
    onClick: onNext,
    scheme,
  });

  const progress = total > 0 ? Math.min(1, Math.max(0, step / total)) : 0;

  return (
    <div className="flex min-h-full flex-col bg-bg">
      <div className="flex items-center gap-3 px-4 pt-4">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Назад"
            className="-ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink
                       transition active:scale-90"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <span className="h-8 w-8 shrink-0" aria-hidden />
        )}

        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-hair"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={0}
          aria-valuemax={total}
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>

      <div className={`flex flex-1 flex-col px-5 pt-6 ${contentClassName}`}>
        {emoji && <div className="mb-3 text-center text-[52px] leading-none">{emoji}</div>}

        {title && <h1 className="text-center text-[26px] font-bold leading-tight text-ink">{title}</h1>}

        {subtitle && <p className="mx-auto mt-2.5 max-w-[19rem] text-center text-[14px] leading-snug text-muted">{subtitle}</p>}

        <div className="mt-6 flex-1">{children}</div>
      </div>

      <MainButtonSpacer />
    </div>
  );
}
