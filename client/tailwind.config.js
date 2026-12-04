/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Noto Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        campfire: {
          canvas: '#070A14',
          surface: 'rgba(15, 23, 42, 0.84)',
          amber: '#F59E0B',
          crimson: '#EF4444',
          moonlight: '#818CF8',
        },
      },
    },
  },
  plugins: [],
};
