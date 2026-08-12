/**
 * Добавление еды по фотографии.
 *
 * Пока сервер распознавания не настроен, экран честно об этом сообщает и предлагает
 * описать блюдо текстом. Показывать выдуманное блюдо по реальному фото нельзя:
 * это хуже, чем отсутствие функции.
 */

import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { ScreenHeader } from '../components/ScreenHeader.jsx';
import { recognizePhoto, checkRecognitionAvailable, RecognitionError } from '../lib/recognize.js';
import { useMainButton, useBackButton } from '../lib/tgHooks.js';
import { MainButtonSpacer } from '../components/TgChrome.jsx';
import { useTheme } from '../lib/useTheme.js';
import { haptic } from '../lib/tg.js';
import { buildMeal } from '../lib/meal.js';
import { makeThumbnail } from '../lib/recognize.js';

/** Время записи: сегодня — текущее, прошедший день — полночь. */
function mealDate(date) {
  const now = new Date();
  const target = new Date(date);
  if (target.toDateString() === now.toDateString()) return now;
  target.setHours(0, 0, 0, 0);
  return target;
}

const STATUS = {
  IDLE: 'idle',
  CHECKING: 'checking',
  ANALYZING: 'analyzing',
  READY: 'ready',
  ERROR: 'error',
};

export function AddPhoto({ mode, date, onClose, onFallbackToText, onCreated }) {
  const { t, dispatch } = useApp();
  const { scheme } = useTheme();
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  const [status, setStatus] = useState(STATUS.CHECKING);
  const [available, setAvailable] = useState(false);
  const [preview, setPreview] = useState(null);
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);

  useBackButton(onClose);

  // Сначала спрашиваем сервер, готов ли он. Незачем давать снимать фото,
  // если распознавать его всё равно некому.
  useEffect(() => {
    let cancelled = false;
    checkRecognitionAvailable().then((result) => {
      if (cancelled) return;
      setAvailable(result.available);
      setStatus(STATUS.IDLE);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Объектные URL держат файл в памяти, пока их явно не отозвать.
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const handleFile = async (file) => {
    if (!file) return;

    fileRef.current = file;
    setPreview(URL.createObjectURL(file));
    setStatus(STATUS.ANALYZING);
    setError(null);

    try {
      const result = await recognizePhoto(file);
      setItems(result.items);
      setStatus(STATUS.READY);
      haptic.success();
    } catch (caught) {
      haptic.error();
      setError(caught instanceof RecognitionError ? caught : new RecognitionError('unknown', String(caught.message)));
      setStatus(STATUS.ERROR);
    }
  };

  /**
   * Сохраняем так же, как при вводе текстом: одно блюдо, распознанные позиции —
   * его ингредиенты. Иначе фотография одной тарелки превращалась бы в несколько
   * записей дневника, а карточка блюда для них не открывалась.
   */
  const save = async () => {
    if (items.length === 0) return;
    haptic.success();

    // Миниатюру делаем сами: объектная ссылка (blob:) живёт только до перезагрузки,
    // а полноразмерное фото в base64 весит под двести килобайт и за пару десятков
    // снимков переполнит localStorage. 96 пикселей хватает для списка.
    const photo = await makeThumbnail(fileRef.current).catch(() => null);

    const meal = buildMeal(items, { source: 'photo', photo, createdAt: mealDate(date) });
    dispatch({ type: 'addEntries', date, entries: [meal] });

    // Переход и закрытие — одно и то же действие: если позвать оба,
    // onClose вернёт на главный экран и перекроет открытую карточку блюда.
    if (onCreated) onCreated(meal);
    else onClose();
  };

  useMainButton({
    text: t('manual.addToDiary'),
    visible: status === STATUS.READY,
    enabled: items.length > 0,
    onClick: save,
    scheme,
  });

  return (
    <div className="min-h-full bg-bg pb-6">
      <ScreenHeader title={t(mode === 'camera' ? 'scan.camera.title' : 'scan.gallery.title')} onClose={onClose} />

      <div className="px-4">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture={mode === 'camera' ? 'environment' : undefined}
          onChange={(event) => handleFile(event.target.files?.[0])}
          className="hidden"
        />

        {preview && (
          <img
            src={preview}
            alt=""
            className="mb-4 aspect-square w-full rounded-card object-cover"
          />
        )}

        {status === STATUS.CHECKING && <Skeleton />}

        {status === STATUS.IDLE && !available && (
          <NotConfigured t={t} onFallbackToText={onFallbackToText} />
        )}

        {status === STATUS.IDLE && available && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center rounded-card border-2 border-dashed border-hair
                       bg-card px-6 py-12 transition active:scale-[.99]"
          >
            <span className="text-[46px]">{mode === 'camera' ? '📷' : '🖼️'}</span>
            <span className="mt-3 text-[16px] font-semibold text-ink">
              {t(mode === 'camera' ? 'scan.camera.title' : 'scan.pick')}
            </span>
          </button>
        )}

        {status === STATUS.ANALYZING && (
          <div className="card flex flex-col items-center px-6 py-10">
            <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-hair border-t-accent" />
            <p className="mt-4 text-[15px] font-medium text-ink">{t('scan.analyzing')}</p>
            <p className="mt-1 text-[13px] text-muted">Обычно занимает пару секунд</p>
          </div>
        )}

        {status === STATUS.ERROR && (
          <div className="card p-5 text-center">
            <span className="text-[40px]">😕</span>
            <p className="mt-2 text-[15px] font-semibold text-ink">{errorTitle(error, t)}</p>
            <p className="mt-1 text-[13px] leading-snug text-muted">{errorHint(error)}</p>

            <button type="button" onClick={() => inputRef.current?.click()} className="btn-primary mt-4">
              {t('scan.retake')}
            </button>
            <button type="button" onClick={onFallbackToText} className="mt-3 text-[15px] font-medium text-accent">
              {t('add.manual')}
            </button>
          </div>
        )}

        {status === STATUS.READY && (
          <>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-[17px] font-bold text-ink">{t('scan.result')}</h2>
              <span className="text-[13px] text-muted">
                {t('scan.confidence')}: {Math.round((items[0]?.confidence ?? 0.7) * 100)}%
              </span>
            </div>

            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id} className="card flex items-center gap-3 p-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl2 bg-bg text-[22px]">
                    {item.emoji ?? '🍽️'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-ink">{item.name}</p>
                    <p className="text-[12px] text-muted">
                      {item.grams} {t('common.grams')}
                    </p>
                  </div>
                  <span className="text-[15px] font-bold text-ink">{item.calories}</span>
                </li>
              ))}
            </ul>

            <p className="mt-3 rounded-xl2 bg-fat-soft px-3 py-2.5 text-[12px] leading-snug text-muted">
              Оценка по фотографии всегда приблизительная: не видно масла, жирности и точного веса порции.
              Погрешность обычно 20–30%. Если знаете вес — поправьте.
            </p>
          </>
        )}
      </div>

      <MainButtonSpacer />
    </div>
  );
}

function NotConfigured({ t, onFallbackToText }) {
  return (
    <div className="card p-5 text-center">
      <span className="text-[40px]">🚧</span>
      <p className="mt-2 text-[16px] font-semibold text-ink">Распознавание по фото ещё не подключено</p>
      <p className="mt-1.5 text-[13px] leading-snug text-muted">
        Нужен сервер с ключом модели. Пока фотография не превратится в блюдо — но текстом всё работает
        уже сейчас, и точность там даже выше.
      </p>
      <button type="button" onClick={onFallbackToText} className="btn-primary mt-4">
        {t('add.manual')}
      </button>
    </div>
  );
}

function Skeleton() {
  return <div className="h-40 w-full animate-pulse rounded-card bg-card" />;
}

function errorTitle(error, t) {
  switch (error?.code) {
    case 'empty':
      return 'На фото не видно еды';
    case 'quota':
      return 'Закончился баланс';
    case 'auth':
      return 'Не удалось подтвердить запрос';
    case 'unconfigured':
      return 'Распознавание не настроено';
    case 'network':
      return 'Сервер недоступен';
    default:
      return t('scan.failed');
  }
}

function errorHint(error) {
  switch (error?.code) {
    case 'empty':
      return 'Попробуйте снять тарелку целиком, при хорошем освещении.';
    case 'quota':
      return 'Пополните баланс OpenRouter, чтобы продолжить.';
    case 'auth':
      return 'Откройте приложение через Telegram, а не по прямой ссылке.';
    case 'network':
      return 'Проверьте соединение или добавьте блюдо текстом.';
    default:
      return 'Можно попробовать другое фото или описать блюдо словами.';
  }
}
