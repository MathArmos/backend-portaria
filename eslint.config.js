// @ts-check
const js = require('@eslint/js');
const tseslint = require('typescript-eslint');
const prettier = require('eslint-config-prettier');

module.exports = tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'prisma/migrations/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // TypeScript's compiler already reports undefined references; no-undef produces false
      // positives for Node.js globals (console, process, fetch) in TS projects.
      'no-undef': 'off',

      // Downgraded warn — 30 occurrences across test files (unused imports and local
      // assignments from destructured factory calls); dedicated cleanup tracked separately.
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],

      '@typescript-eslint/no-explicit-any': 'warn',

      // Downgraded warn — 32 CJS require() calls in eslint.config.js, jest.config.js,
      // scripts/*.js, and test-isolation patterns (jest module registry resets).
      // Converting to dynamic import() is a separate migration task.
      '@typescript-eslint/no-require-imports': 'warn',

      // Downgraded warn — 6 occurrences in CircuitBreaker and middleware type signatures
      // where Function is used as a generic callback placeholder.
      // Explicit typing of each callback tracked separately.
      '@typescript-eslint/no-unsafe-function-type': 'warn',
    },
  },
  prettier,
);
