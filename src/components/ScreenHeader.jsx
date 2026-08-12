/** Шапка внутреннего экрана: круглая кнопка «назад», заголовок по центру, слот справа. */

export function ScreenHeader({ title, onClose, right }) {
  return (
    <header className="flex items-center gap-2 px-4 py-4">
      <button
        type="button"
        onClick={onClose}
        aria-label="Назад"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-ink shadow-card
                   transition active:scale-90"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <h1 className="flex-1 text-center text-[18px] font-bold text-ink">{title}</h1>

      <span className="flex h-9 w-9 shrink-0 items-center justify-center">{right}</span>
    </header>
  );
}
