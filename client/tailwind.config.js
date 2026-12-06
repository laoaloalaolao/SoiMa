/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Baloo 2"', '"Nunito"', 'system-ui', 'sans-serif'],
        sans: ['"Nunito"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Nunito"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        lacquer: {
          deep: 'var(--bg-lacquer-deep)',
          surface: 'var(--bg-lacquer-surface)',
          board: 'var(--bg-lacquer-board)',
          elevated: 'var(--bg-lacquer-elevated)',
        },
        paper: {
          cream: 'var(--paper-cream)',
          ivory: 'var(--paper-ivory)',
          parchment: 'var(--paper-parchment)',
          gold: 'var(--paper-gold-tint)',
        },
        ink: {
          primary: 'var(--ink-primary)',
          secondary: 'var(--ink-secondary)',
          muted: 'var(--ink-muted)',
          hairline: 'var(--ink-hairline)',
        },
      },
    },
  },
  plugins: [],
};
