/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        obsidian: {
          950: '#07080B',
          900: '#0C0E13',
          850: '#12151D',
          800: '#171B26',
          750: '#1E2330',
          700: '#272E40',
        },
      },
      boxShadow: {
        ember: '0 0 32px -6px rgba(245, 158, 11, 0.32)',
        emeraldGlow: '0 0 28px -6px rgba(16, 185, 129, 0.28)',
        crimsonGlow: '0 0 30px -6px rgba(244, 63, 94, 0.35)',
      },
    },
  },
  plugins: [],
};
