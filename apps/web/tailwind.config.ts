import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: 'var(--brand-50)',
          500: 'var(--brand-500)',
          700: 'var(--brand-700)',
        },
        cta: {
          DEFAULT: 'var(--cta)',
          hover: 'var(--cta-hover)',
        },
        accent: 'var(--accent)',
        sand: {
          50: 'var(--sand-50)',
          100: 'var(--sand-100)',
          300: 'var(--sand-300)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          muted: 'var(--ink-muted)',
        },
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'var(--font-arabic)', 'serif'],
        body: ['var(--font-body)', 'var(--font-arabic)', 'sans-serif'],
      },
      boxShadow: {
        card: '0 16px 40px rgba(20, 38, 43, 0.06)',
      },
    },
  },
  plugins: [],
};

export default config;
