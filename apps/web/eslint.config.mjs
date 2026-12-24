import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/** Stricter limits for the Phase 2 admin code (docs/ENGINEERING_STANDARDS.md, sections 3 and 5). */
const adminStandards = {
  files: ['src/components/admin/**', 'src/app/*/admin/**', 'src/lib/admin-api/**'],
  ignores: ['**/*.test.ts', '**/fixtures.ts'],
  rules: {
    'max-lines': ['error', { max: 200 }],
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-non-null-assertion': 'error',
  },
};

const config = [...compat.extends('next/core-web-vitals', 'next/typescript'), adminStandards];

export default config;
