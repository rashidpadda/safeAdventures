import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/** The Phase 2 admin code (docs/ENGINEERING_STANDARDS.md, sections 3 and 5). */
const adminFiles = ['src/components/admin/**', 'src/app/*/admin/**', 'src/lib/admin-api/**'];
const adminTypes = {
  files: adminFiles,
  rules: {
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-non-null-assertion': 'error',
  },
};
/** Tests and fixtures are exempt from the size limit only. */
const adminSize = {
  files: adminFiles,
  ignores: ['**/*.test.ts', '**/fixtures.ts'],
  rules: { 'max-lines': ['error', { max: 200 }] },
};

const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  adminTypes,
  adminSize,
];

export default config;
