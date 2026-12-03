export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        jakarta: ['Plus Jakarta Sans Variable', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          soft: 'rgb(var(--ink-soft) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted) / <alpha-value>)',
        },
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        court: {
          50: 'rgb(var(--court-50) / <alpha-value>)',
          100: 'rgb(var(--court-100) / <alpha-value>)',
          500: 'rgb(var(--court-500) / <alpha-value>)',
          600: 'rgb(var(--court-600) / <alpha-value>)',
          700: 'rgb(var(--court-700) / <alpha-value>)',
        },
        leaf: 'rgb(var(--leaf) / <alpha-value>)',
        grass: 'rgb(var(--grass) / <alpha-value>)',
        forest: 'rgb(var(--forest) / <alpha-value>)',
        sun: {
          400: '#ffb43b',
          500: '#ff9d1c',
        },
      },
      boxShadow: {
        soft: '0 2px 8px -2px rgba(15,18,34,0.08), 0 8px 24px -8px rgba(15,18,34,0.10)',
        lift: '0 8px 28px -6px rgba(15,18,34,0.18)',
        glow: '0 10px 40px -8px rgba(59,99,255,0.45)',
      },
      borderRadius: {
        '2xl': '0.875rem',
        '3xl': '1.125rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'sheet-up': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        marquee: { '100%': { transform: 'translateX(-50%)' } },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'pop': {
          '0%': { transform: 'scale(.8)', opacity: '0' },
          '60%': { transform: 'scale(1.08)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        marquee: 'marquee 28s linear infinite',
        'fade-up': 'fade-up .45s cubic-bezier(.22,1,.36,1) both',
        'sheet-up': 'sheet-up .35s cubic-bezier(.22,1,.36,1) both',
        'scale-in': 'scale-in .25s cubic-bezier(.22,1,.36,1) both',
        pop: 'pop .4s cubic-bezier(.34,1.56,.64,1) both',
      },
    },
  },
  plugins: [],
}
