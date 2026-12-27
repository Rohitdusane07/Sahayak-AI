/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          950: 'rgb(var(--c-night-950) / <alpha-value>)',
          900: 'rgb(var(--c-night-900) / <alpha-value>)',
          850: 'rgb(var(--c-night-850) / <alpha-value>)',
          800: 'rgb(var(--c-night-800) / <alpha-value>)',
          750: 'rgb(var(--c-night-750) / <alpha-value>)',
          700: 'rgb(var(--c-night-700) / <alpha-value>)',
        },
        primary: {
          300: 'rgb(var(--c-primary-300) / <alpha-value>)',
          400: 'rgb(var(--c-primary-400) / <alpha-value>)',
          500: 'rgb(var(--c-primary-500) / <alpha-value>)',
          600: 'rgb(var(--c-primary-600) / <alpha-value>)',
        },
        accent: {
          cyan: 'rgb(var(--c-accent-cyan) / <alpha-value>)',
          purple: 'rgb(var(--c-accent-purple) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)',
          muted: 'rgb(var(--c-ink-muted) / <alpha-value>)',
        },
        ok: '#22C55E',
        warn: '#F59E0B',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        glow: 'var(--shadow-glow)',
        'glow-cyan': 'var(--shadow-glow-cyan)',
        'glow-purple': 'var(--shadow-glow-purple)',
        card: 'var(--shadow-card)',
        'inner-glow': 'var(--shadow-inner)',
      },
      keyframes: {
        'float-y': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'orb-drift': {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
          '33%': { transform: 'translate(32px, -24px) scale(1.07)' },
          '66%': { transform: 'translate(-22px, 18px) scale(0.95)' },
        },
        'aurora-shift': {
          '0%, 100%': { transform: 'translateX(-8%) rotate(-6deg) scale(1)' },
          '50%': { transform: 'translateX(8%) rotate(4deg) scale(1.12)' },
        },
      },
      animation: {
        'float-y': 'float-y 6s ease-in-out infinite',
        shimmer: 'shimmer 2.8s linear infinite',
        'orb-drift': 'orb-drift 18s ease-in-out infinite',
        'aurora-shift': 'aurora-shift 22s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
