import type { Config } from 'tailwindcss';

// Tokens are hex CSS variables; color-mix keeps opacity modifiers (bg-brand-700/80) working.
const tone = (name: string) =>
  `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // New design system (boards): ink, ivory, terracotta, peach, WhatsApp.
        ink: {
          DEFAULT: tone('--ink'),
          muted: tone('--ink-muted'),
          deep: tone('--ink-deep'),
        },
        ivory: tone('--ivory'),
        stone: tone('--stone'),
        line: tone('--line'),
        'line-strong': tone('--line-strong'),
        peach: tone('--peach'),
        terracotta: {
          DEFAULT: tone('--terracotta'),
          deep: tone('--terracotta-deep'),
        },
        whatsapp: {
          DEFAULT: tone('--whatsapp'),
          ink: tone('--whatsapp-ink'),
          hover: tone('--whatsapp-hover'),
        },
        amber: tone('--amber'),
        mist: tone('--mist'),
        teal: tone('--teal'),
        mint: tone('--mint'),
        surface: tone('--surface'),
        'tone-success': { DEFAULT: tone('--tone-success'), soft: tone('--tone-success-soft') },
        'tone-warning': { DEFAULT: tone('--tone-warning'), soft: tone('--tone-warning-soft') },
        'tone-danger': { DEFAULT: tone('--tone-danger'), soft: tone('--tone-danger-soft') },
        'tone-neutral': { DEFAULT: tone('--tone-neutral'), soft: tone('--tone-neutral-soft') },
        'tone-info': { DEFAULT: tone('--tone-info'), soft: tone('--tone-info-soft') },
        'on-dark': { DEFAULT: tone('--on-dark'), muted: tone('--on-dark-muted') },
        success: tone('--success'),
        warning: tone('--warning'),
        danger: tone('--danger'),
        // Legacy names, re-pointed to the new palette in globals.css (admin and
        // not-yet-migrated pages). Removed in M13.
        brand: {
          50: tone('--brand-50'),
          500: tone('--brand-500'),
          700: tone('--brand-700'),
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
        jet: tone('--jet'),
        'desert-gold': tone('--desert-gold'),
        dune: tone('--dune'),
      },
      fontFamily: {
        sans: ['var(--font-ui)'],
        // Legacy aliases: the old display/poster faces (Anton, Bebas) are gone.
        display: ['var(--font-ui)'],
      },
      boxShadow: {
        card: '0 0 0 1px #efe5d6, 0 18px 34px -26px rgba(16, 42, 44, 0.45)',
        glow: '0 12px 24px -12px rgba(210, 97, 44, 0.8)',
      },
    },
  },
  plugins: [],
};

export default config;
