const names = [
  'primary', 'on-primary', 'primary-container', 'on-primary-container',
  'secondary', 'on-secondary', 'secondary-container', 'on-secondary-container',
  'tertiary', 'on-tertiary', 'tertiary-container', 'on-tertiary-container',
  'error', 'on-error', 'error-container', 'on-error-container',
  'surface', 'surface-dim', 'surface-bright', 'surface-variant',
  'surface-container-lowest', 'surface-container-low', 'surface-container',
  'surface-container-high', 'surface-container-highest',
  'on-surface', 'on-surface-variant', 'outline', 'outline-variant',
  'inverse-surface', 'inverse-on-surface', 'inverse-primary',
];
const colors = Object.fromEntries(names.map((n) => [n, `rgb(var(--md-${n}) / <alpha-value>)`]));

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./app.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors,
      fontFamily: { sans: ['var(--app-font)', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'] },
      fontSize: {
        'display-md': ['calc(45px * var(--type-scale, 1))', { lineHeight: 'calc(52px * var(--type-scale, 1))', fontWeight: '500' }],
        'display-sm': ['calc(36px * var(--type-scale, 1))', { lineHeight: 'calc(44px * var(--type-scale, 1))', fontWeight: '400' }],
        'headline-lg': ['calc(32px * var(--type-scale, 1))', { lineHeight: 'calc(40px * var(--type-scale, 1))', fontWeight: '400' }],
        'headline-md': ['calc(28px * var(--type-scale, 1))', { lineHeight: 'calc(36px * var(--type-scale, 1))', fontWeight: '400' }],
        'headline-sm': ['calc(24px * var(--type-scale, 1))', { lineHeight: 'calc(32px * var(--type-scale, 1))', fontWeight: '400' }],
        'title-lg': ['calc(22px * var(--type-scale, 1))', { lineHeight: 'calc(28px * var(--type-scale, 1))', fontWeight: '400' }],
        'title-md': ['calc(16px * var(--type-scale, 1))', { lineHeight: 'calc(24px * var(--type-scale, 1))', fontWeight: '500', letterSpacing: '0.15px' }],
        'title-sm': ['calc(14px * var(--type-scale, 1))', { lineHeight: 'calc(20px * var(--type-scale, 1))', fontWeight: '500', letterSpacing: '0.1px' }],
        'body-lg': ['calc(16px * var(--type-scale, 1))', { lineHeight: 'calc(24px * var(--type-scale, 1))', letterSpacing: '0.5px' }],
        'body-md': ['calc(14px * var(--type-scale, 1))', { lineHeight: 'calc(20px * var(--type-scale, 1))', letterSpacing: '0.25px' }],
        'body-sm': ['calc(12px * var(--type-scale, 1))', { lineHeight: 'calc(16px * var(--type-scale, 1))', letterSpacing: '0.4px' }],
        'label-lg': ['calc(14px * var(--type-scale, 1))', { lineHeight: 'calc(20px * var(--type-scale, 1))', fontWeight: '500', letterSpacing: '0.1px' }],
        'label-sm': ['calc(11px * var(--type-scale, 1))', { lineHeight: 'calc(16px * var(--type-scale, 1))', fontWeight: '500', letterSpacing: '0.5px' }],
        'label-md': ['calc(12px * var(--type-scale, 1))', { lineHeight: 'calc(16px * var(--type-scale, 1))', fontWeight: '500', letterSpacing: '0.5px' }],
      },
      borderRadius: { 'm3-xl': '28px' },
      transitionTimingFunction: { emphasized: 'var(--spring-spatial)', 'spring-slow': 'var(--spring-spatial-slow)', 'spring-fx': 'var(--spring-effects)', 'spring-bouncy': 'var(--spring-bouncy)' },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'scale-in': { from: { opacity: '0', transform: 'scale(0.86) translateY(10px)' }, to: { opacity: '1', transform: 'scale(1)' } },
        'slide-up': { from: { opacity: '0', transform: 'translateY(32px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'slide-left': { from: { transform: 'translateX(28px)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        eq: { '0%,100%': { transform: 'scaleY(0.3)' }, '50%': { transform: 'scaleY(1)' } },
        rise: { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'card-in': { from: { opacity: '0', transform: 'translateY(12px) scale(0.97)' }, to: { opacity: '1', transform: 'translateY(0) scale(1)' } },
        pop: { from: { transform: 'scale(0.5)', opacity: '0' }, to: { transform: 'scale(1)', opacity: '1' } },
      },
      animation: {
        'fade-in': 'fade-in var(--spring-effects-dur) var(--spring-effects)',
        'scale-in': 'scale-in var(--spring-bouncy-dur) var(--spring-bouncy)',
        'slide-up': 'slide-up var(--spring-bouncy-dur) var(--spring-bouncy)',
        'slide-left': 'slide-left var(--spring-spatial-slow-dur) var(--spring-spatial-slow)',
        rise: 'rise var(--spring-spatial-slow-dur) var(--spring-spatial-slow) both',
        'card-in': 'card-in var(--spring-spatial-slow-dur) var(--spring-spatial-slow) both',
        pop: 'pop var(--spring-bouncy-dur) var(--spring-bouncy) both',
      },
    },
  },
  plugins: [],
};
