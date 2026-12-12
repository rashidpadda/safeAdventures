import type { Config } from 'tailwindcss';

// Tokens are hex CSS variables; color-mix keeps opacity modifiers (bg-brand-700/80) working.
const tone = (name: string) =>
  `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: tone('--brand-50'),
          500: tone('--brand-500'),
          700: tone('--brand-700'),
        },
        cta: {
          DEFAULT: tone('--cta'),
          hover: tone('--cta-hover'),
        },
        accent: tone('--accent'),
        gold: {
          DEFAULT: tone('--gold'),
          dark: tone('--gold-dark'),
        },
        sand: {
          50: tone('--sand-50'),
          100: tone('--sand-100'),
          300: tone('--sand-300'),
        },
        ink: {
          DEFAULT: tone('--ink'),
          muted: tone('--ink-muted'),
        },
        surface: tone('--surface'),
        jet: tone('--jet'),
        charcoal: tone('--charcoal'),
        'royal-gold': tone('--royal-gold'),
        champagne: tone('--champagne'),
        sunset: tone('--sunset'),
        'desert-gold': tone('--desert-gold'),
        dune: tone('--dune'),
        dusk: tone('--dusk'),
        night: tone('--night'),
        ember: tone('--ember'),
        success: tone('--success'),
        warning: tone('--warning'),
        danger: tone('--danger'),
      },
      fontFamily: {
        display: ['var(--font-display)', 'var(--font-kufi)', 'sans-serif'],
        poster: ['var(--font-poster)', 'var(--font-kufi)', 'sans-serif'],
        body: ['var(--font-body)', 'var(--font-arabic)', 'sans-serif'],
        kufi: ['var(--font-kufi)', 'var(--font-arabic)', 'sans-serif'],
      },
      boxShadow: {
        card: '0 18px 44px rgba(40, 30, 5, 0.10)',
        glow: '0 0 40px -8px rgba(212, 175, 55, 0.55)',
      },
    },
  },
  plugins: [],
};

export default config;
