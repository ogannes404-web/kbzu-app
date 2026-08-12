/**
 * Тема оформления.
 *
 * Ведущий источник — Telegram.WebApp.colorScheme, он же присылает событие themeChanged,
 * когда пользователь переключает тему в самом клиенте. Вне Telegram ориентируемся
 * на системную настройку браузера.
 *
 * Класс `dark` вешается на <html>, а конкретные цвета живут в CSS-переменных (index.css).
 */

import { useEffect, useState } from 'react';
import { tg } from './tg.js';

function currentScheme() {
  if (tg?.colorScheme === 'dark' || tg?.colorScheme === 'light') return tg.colorScheme;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function useTheme() {
  const [scheme, setScheme] = useState(currentScheme);

  useEffect(() => {
    const apply = () => setScheme(currentScheme());

    tg?.onEvent?.('themeChanged', apply);

    // Системную тему слушаем только вне Telegram: внутри клиента она может
    // не совпадать с темой самого Telegram, и приложение начнёт мигать.
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const listenSystem = tg?.isMock && media;
    if (listenSystem) media.addEventListener('change', apply);

    return () => {
      tg?.offEvent?.('themeChanged', apply);
      if (listenSystem) media.removeEventListener('change', apply);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', scheme === 'dark');
    root.dataset.theme = scheme;

    // Красим шапку и фон самого клиента Telegram под приложение,
    // иначе вокруг мини-аппа остаётся полоса чужого цвета.
    const background = scheme === 'dark' ? '#0F1115' : '#F4F4F7';
    try {
      tg?.setBackgroundColor?.(background);
      tg?.setHeaderColor?.(background);
    } catch {
      /* старые клиенты не умеют — не страшно */
    }
  }, [scheme]);

  return { scheme, isDark: scheme === 'dark' };
}
