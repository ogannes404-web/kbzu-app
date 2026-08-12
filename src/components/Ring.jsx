/**
 * Кольцевой индикатор прогресса.
 *
 * Используется и для большого кольца калорий на главном, и для маленьких колец Б/Ж/У,
 * и для круга расчёта в онбординге — отличаются только размером и цветом.
 */

import { calcProgress } from '../lib/calc.js';

export function Ring({
  value = 0,
  goal = 100,
  size = 72,
  stroke = 6,
  color = 'rgb(var(--c-accent))',
  trackColor = 'rgb(var(--c-hair))',
  children,
  className = '',
}) {
  const progress = calcProgress(value, goal);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  // Полный круг при 100% рисуется как нулевой отступ; из-за сглаживания
  // остаётся щель, поэтому у заполненного кольца отступ явно зануляем.
  const offset = progress >= 1 ? 0 : circumference * (1 - progress);

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">{children}</div>
    </div>
  );
}

/** Горизонтальная полоса прогресса. */
export function Bar({ value = 0, goal = 10, color = 'rgb(var(--c-accent))', className = '' }) {
  const progress = calcProgress(value, goal);
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-hair ${className}`}>
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${progress * 100}%`, background: color }}
      />
    </div>
  );
}

/**
 * Шкала «Полезность» — с градиентом от красного к зелёному.
 *
 * Градиент рисуется во всю ширину шкалы, а не по длине заполнения: цвет должен
 * означать «насколько это полезно», поэтому у отметки 8 из 10 конец полосы
 * зелёный независимо от того, где она обрывается.
 */
export function HealthBar({ value = 0, goal = 10, className = '' }) {
  const progress = calcProgress(value, goal);
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-hair ${className}`}>
      <div
        className="h-full overflow-hidden rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${progress * 100}%` }}
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${100 / Math.max(progress, 0.001)}%`,
            background: 'linear-gradient(90deg, #F0533F 0%, #F5A623 35%, #E8DE28 60%, #7BC62D 100%)',
          }}
        />
      </div>
    </div>
  );
}
