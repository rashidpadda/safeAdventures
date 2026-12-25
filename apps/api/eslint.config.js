const tseslint = require('typescript-eslint');

/** Controllers from before the layering. Each leaves this list when it is replaced. */
const LEGACY_ADMIN = ['src/admin/admin.controller.ts', 'src/admin/admin-catalog.controller.ts'];
/** The one file outside a repository that opens a database session. */
const SESSIONS = 'src/admin/platform/transaction-runner.ts';

const DATABASE_PACKAGES = ['mongoose', 'mongodb', '@nestjs/mongoose'];
const MONGO_MESSAGE = 'MongoDB access belongs in a *.repository.ts file.';

module.exports = tseslint.config(
  { ignores: ['dist/**'] },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ['src/**/*.ts'] })),
  {
    files: ['src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // The layer and size rules of docs/BACKEND_STANDARDS.md §1.
  {
    files: ['src/admin/**/*.ts'],
    ignores: ['**/*.spec.ts', ...LEGACY_ADMIN],
    rules: {
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['src/admin/**/*.ts'],
    ignores: ['**/*.spec.ts', '**/*.{repository,schema,module}.ts', ...LEGACY_ADMIN, SESSIONS],
    rules: {
      // Types only, such as ClientSession, may be imported anywhere.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: DATABASE_PACKAGES.map((name) => ({
            name,
            message: MONGO_MESSAGE,
            allowTypeImports: true,
          })),
        },
      ],
      // `import()` is not an import declaration, so the rule above does not see it.
      'no-restricted-syntax': [
        'error',
        {
          selector: `ImportExpression[source.value=/^(${DATABASE_PACKAGES.join('|').replace('/', '\\/')})$/]`,
          message: MONGO_MESSAGE,
        },
      ],
    },
  },
);
