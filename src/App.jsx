/**
 * Корень приложения: тема, инициализация Telegram и переключение экранов.
 *
 * Полноценный роутер здесь избыточен — экранов немного, а адресная строка
 * внутри мини-аппа пользователю не видна.
 */

import { useEffect, useState } from 'react';
import { useApp } from './store/AppContext.jsx';
import { useTheme } from './lib/useTheme.js';
import { initTelegram, haptic } from './lib/tg.js';
import { TgChrome } from './components/TgChrome.jsx';
import { Onboarding } from './screens/onboarding/Onboarding.jsx';
import { Home } from './screens/Home.jsx';
import { Profile } from './screens/Profile.jsx';
import { Paywall } from './screens/Paywall.jsx';
import { AddMealSheet } from './screens/AddMealSheet.jsx';
import { AddPhoto } from './screens/AddPhoto.jsx';
import { MealDetail } from './screens/MealDetail.jsx';
import { Stats } from './screens/Stats.jsx';
import { Splash } from './components/Splash.jsx';
import { startOfDay } from './lib/calc.js';
import { logScreen } from './lib/devlog.js';

export function App() {
  const { state, dispatch, t } = useApp();
  useTheme();

  const [screen, setScreen] = useState({ name: 'home' });
  const [selectedDate] = useState(() => startOfDay(new Date()));
  const [booting, setBooting] = useState(true);
  const [addSheet, setAddSheet] = useState(false);

  useEffect(() => {
    initTelegram();
  }, []);

  // Отмечаем в журнале отладки, на каком экране находится человек.
  // В собранном приложении logScreen — пустая функция.
  useEffect(() => {
    logScreen(screen.name, screen.entry ? { detail: screen.entry.name } : undefined);
  }, [screen]);

  if (booting) return <Splash onDone={() => setBooting(false)} />;

  if (!state.onboardingDone) {
    return (
      <>
        <Onboarding />
        <TgChrome />
      </>
    );
  }

  const goHome = () => setScreen({ name: 'home' });

  const openAdd = (kind) => {
    // Текст — шторка поверх текущего экрана, фото — отдельный экран с камерой.
    if (kind === 'text') setAddSheet(true);
    else setScreen({ name: 'addPhoto', mode: kind });
  };

  return (
    <>
      {screen.name === 'home' && (
        <Home
          onOpenProfile={() => setScreen({ name: 'profile' })}
          onOpenStats={() => setScreen({ name: 'stats' })}
          onAdd={openAdd}
          onOpenEntry={(entry, day) => setScreen({ name: 'meal', entry, day })}
        />
      )}

      {screen.name === 'stats' && <Stats onClose={goHome} />}

      {screen.name === 'meal' && <MealDetail entry={screen.entry} date={screen.day} onClose={goHome} />}

      {screen.name === 'profile' && (
        <Profile onClose={goHome} onPaywall={() => setScreen({ name: 'paywall' })} />
      )}

      {screen.name === 'paywall' && <Paywall onClose={() => setScreen({ name: 'profile' })} />}

      {screen.name === 'addPhoto' && (
        <AddPhoto
          mode={screen.mode}
          date={selectedDate}
          onClose={goHome}
          onFallbackToText={() => {
            goHome();
            setAddSheet(true);
          }}
          onCreated={(meal) => setScreen({ name: 'meal', entry: meal, day: selectedDate })}
        />
      )}

      {/*
        После разбора описания сразу открываем карточку блюда — там правятся
        порции, состав и время. Отдельного экрана «проверьте, что я понял» нет,
        как и в оригинале.
      */}
      {addSheet && (
        <AddMealSheet
          date={selectedDate}
          onClose={() => setAddSheet(false)}
          onCreated={(meal) => {
            setAddSheet(false);
            setScreen({ name: 'meal', entry: meal, day: selectedDate });
          }}
        />
      )}

      {!state.settings.welcomeSeen && (
        <WelcomeModal
          t={t}
          onClose={() => {
            haptic.success();
            dispatch({ type: 'setting', key: 'welcomeSeen', value: true });
          }}
        />
      )}

      <TgChrome />
    </>
  );
}

/** Приветствие с триалом — показывается один раз, сразу после онбординга. */
function WelcomeModal({ onClose, t }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
      <div className="absolute inset-0 animate-fade-in bg-black/50" />

      <div className="relative w-full max-w-sm animate-pop-in rounded-card bg-card p-6 text-center shadow-sheet">
        <div className="text-[52px] leading-none">🎉</div>

        <h2 className="mt-3 text-[22px] font-bold text-ink">{t('welcome.title')}</h2>
        <p className="mt-2 text-[14px] text-muted">{t('welcome.got')}</p>
        <p className="mt-1 text-[24px] font-bold leading-tight text-accent">{t('welcome.days')}</p>
        <p className="mt-2 text-[13px] text-muted">{t('welcome.hint')}</p>

        <button type="button" onClick={onClose} className="btn-dark mt-5">
          {t('welcome.cta')}
        </button>
      </div>
    </div>
  );
}
