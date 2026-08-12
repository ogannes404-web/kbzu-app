/**
 * Хуки для нативных кнопок Telegram.
 *
 * Экран объявляет, какой должна быть MainButton, а хук приводит её в это состояние
 * и убирает за собой при размонтировании. Вне Telegram те же вызовы управляют моком,
 * который рисуется компонентом TgChrome — поведение экранов при этом не меняется.
 */

import { useEffect, useRef } from 'react';
import { tg } from './tg.js';

/** Цвета нативных кнопок. Telegram принимает только hex-строки. */
export const MAIN_BUTTON_COLORS = {
  light: { color: '#6366F1', textColor: '#FFFFFF' },
  dark: { color: '#8184FA', textColor: '#0C0D14' },
  disabled: { light: '#C7C9F6', dark: '#3A3D57' },
};

export function useMainButton({ text, onClick, visible = true, enabled = true, progress = false, scheme = 'light' }) {
  // Обработчик держим в ref: иначе каждая перерисовка родителя переподписывала бы
  // кнопку, а Telegram при частой отписке успевает потерять клик.
  const handlerRef = useRef(onClick);
  handlerRef.current = onClick;

  useEffect(() => {
    const button = tg.MainButton;
    if (!button) return undefined;

    const handler = () => handlerRef.current?.();
    button.onClick(handler);

    return () => {
      button.offClick(handler);
    };
  }, []);

  useEffect(() => {
    const button = tg.MainButton;
    if (!button) return undefined;

    const palette = MAIN_BUTTON_COLORS[scheme] ?? MAIN_BUTTON_COLORS.light;

    button.setParams({
      text: String(text ?? ''),
      is_visible: visible,
      is_active: enabled,
      color: enabled ? palette.color : MAIN_BUTTON_COLORS.disabled[scheme] ?? MAIN_BUTTON_COLORS.disabled.light,
      text_color: palette.textColor,
    });

    if (progress) button.showProgress();
    else button.hideProgress();

    return () => {
      button.hideProgress();
    };
  }, [text, visible, enabled, progress, scheme]);

  // Кнопка живёт дольше экрана — обязательно прячем её на выходе,
  // иначе она останется висеть на следующем экране с чужой подписью.
  useEffect(
    () => () => {
      tg.MainButton?.hide();
    },
    [],
  );
}

/** Системная кнопка «назад». Передайте null, чтобы скрыть её на этом экране. */
export function useBackButton(onClick) {
  const handlerRef = useRef(onClick);
  handlerRef.current = onClick;

  useEffect(() => {
    const button = tg.BackButton;
    if (!button) return undefined;

    if (!onClick) {
      button.hide();
      return undefined;
    }

    const handler = () => handlerRef.current?.();
    button.onClick(handler);
    button.show();

    return () => {
      button.offClick(handler);
      button.hide();
    };
    // Пересоздаём подписку только при появлении/исчезновении обработчика,
    // а не при каждом его изменении — сам вызов идёт через ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(onClick)]);
}
