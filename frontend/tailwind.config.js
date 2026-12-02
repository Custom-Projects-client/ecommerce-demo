/**
 * Swarnika design tokens — see docs/DESIGN_SYSTEM.md.
 * Neutral-first palette (warm stone), one brand accent (oxblood) used sparingly,
 * champagne gold for small details only. Token names are semantic, values are tuned for WCAG AA.
 */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1440px' },
    extend: {
      colors: {
        // Neutrals (surfaces & borders)
        ivory: { DEFAULT: '#FAF9F7', 100: '#F4F2EE', 200: '#E7E3DD', 300: '#D6D1C9' },
        // Text
        ink: { DEFAULT: '#1A1714', soft: '#4F4842', muted: '#6F6760' },
        // Brand accent — oxblood
        maroon: { 50: '#F8F1F2', 100: '#EFDDE1', 300: '#C48E9B', 500: '#7D2E43', 700: '#5E2133', 800: '#4C1A29', 900: '#2F0F19' },
        // Detail accent — champagne gold
        gold: { 100: '#F5EEE2', 300: '#DCC59E', 500: '#A9854A', 600: '#8A6A35', 700: '#6B5228' },
        success: '#1E7A4C',
        danger: '#B42318',
      },
      fontFamily: {
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        // [size, { lineHeight, letterSpacing }]
        'display-xl': ['4rem', { lineHeight: '1.02', letterSpacing: '-0.035em' }],
        'display-lg': ['3rem', { lineHeight: '1.06', letterSpacing: '-0.03em' }],
        'display-md': ['2.25rem', { lineHeight: '1.1', letterSpacing: '-0.025em' }],
        'display-sm': ['1.75rem', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
      },
      borderRadius: { lg: '10px', xl: '12px', '2xl': '16px', '3xl': '24px' },
      boxShadow: {
        card: '0 1px 2px rgba(26,23,20,0.04)',
        lift: '0 16px 40px -16px rgba(26,23,20,0.22)',
        pop: '0 24px 64px -20px rgba(26,23,20,0.35)',
        ring: '0 0 0 1px rgba(26,23,20,0.06)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'fade-up': { '0%': { opacity: 0, transform: 'translateY(6px)' }, '100%': { opacity: 1, transform: 'none' } },
        'fade-in': { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        'slide-in': { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'none' } },
        'slide-up': { '0%': { transform: 'translateY(100%)' }, '100%': { transform: 'none' } },
        'slide-left': { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'none' } },
        ticker: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        grow: { '0%': { width: '0%' }, '100%': { width: '100%' } },
        pop: { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
        'fade-up': 'fade-up .4s cubic-bezier(0.22,1,0.36,1) both',
        'fade-in': 'fade-in .25s ease-out both',
        'slide-in': 'slide-in .32s cubic-bezier(0.22,1,0.36,1) both',
        'slide-up': 'slide-up .32s cubic-bezier(0.22,1,0.36,1) both',
        'slide-left': 'slide-left .32s cubic-bezier(0.22,1,0.36,1) both',
        pop: 'pop .35s ease-out',
      },
    },
  },
  plugins: [],
};
