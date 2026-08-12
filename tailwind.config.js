/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Вся палитра идёт через CSS-переменные (см. src/index.css),
        // чтобы светлая/тёмная тема переключалась по Telegram.WebApp.colorScheme
        // без перерисовки классов.
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        'accent-strong': 'rgb(var(--c-accent-strong) / <alpha-value>)',
        'accent-soft': 'rgb(var(--c-accent-soft) / <alpha-value>)',
        'accent-ink': 'rgb(var(--c-accent-ink) / <alpha-value>)',
        violet2: 'rgb(var(--c-violet) / <alpha-value>)',
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        card: 'rgb(var(--c-card) / <alpha-value>)',
        elevated: 'rgb(var(--c-elevated) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        hair: 'rgb(var(--c-hair) / <alpha-value>)',
        prot: 'rgb(var(--c-prot) / <alpha-value>)',
        'prot-soft': 'rgb(var(--c-prot-soft) / <alpha-value>)',
        fat: 'rgb(var(--c-fat) / <alpha-value>)',
        'fat-soft': 'rgb(var(--c-fat-soft) / <alpha-value>)',
        carb: 'rgb(var(--c-carb) / <alpha-value>)',
        'carb-soft': 'rgb(var(--c-carb-soft) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
        success: 'rgb(var(--c-success) / <alpha-value>)',
      },
      borderRadius: {
        xl2: '18px',
        card: '20px',
      },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / 0.04), 0 8px 24px -12px rgb(0 0 0 / 0.12)',
        fab: '0 8px 24px -6px rgb(var(--c-accent) / 0.55)',
        sheet: '0 -8px 40px -12px rgb(0 0 0 / 0.35)',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'Segoe UI', 'Roboto', 'Inter', 'sans-serif'],
      },
      keyframes: {
        'sheet-up': {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'pop-in': {
          from: { opacity: '0', transform: 'scale(.92)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'sheet-up': 'sheet-up .28s cubic-bezier(.22,1,.36,1)',
        'fade-in': 'fade-in .2s ease-out',
        'pop-in': 'pop-in .25s cubic-bezier(.22,1,.36,1)',
      },
    },
  },
  plugins: [],
};
