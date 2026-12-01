import tseslint from 'typescript-eslint';
import i18next from 'eslint-plugin-i18next';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import noOnlyTests from 'eslint-plugin-no-only-tests';
import prettier from 'eslint-plugin-prettier';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactEffectPlugin from 'eslint-plugin-react-you-might-not-need-an-effect';
import sonarjs from 'eslint-plugin-sonarjs';

export default [
  {
    ignores: [
      '**/*.cjs',
      '**/publish/**',
      '**/dist/**',
      '**/build/**',
      '**/node_modules/**',
      '**/coverage/**',
      '**/*.test.*',
      '**/*.cy.*',
      '**/*.fixture.*',
      '**/generated/**',
      '**/*.config.*',
    ],
  },
  {
    files: ['frontend/**/*.{ts,tsx}', 'platform/**/*.{ts,tsx}', 'framework/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      i18next,
      'jsx-a11y': jsxA11y,
      'no-only-tests': noOnlyTests,
      prettier,
      react,
      'react-hooks': reactHooks,
      'react-you-might-not-need-an-effect': reactEffectPlugin,
      sonarjs,
    },
    rules: {
      ...reactEffectPlugin.configs.recommended.rules,
      'react-you-might-not-need-an-effect/no-reset-all-state-on-prop-change': 'error',
      'react-you-might-not-need-an-effect/no-external-store-subscription': 'error',
      'max-lines': ['warn', 500],
      'max-lines-per-function': ['warn', 200],
      complexity: ['warn', 20],
      'max-depth': ['warn', 4],
      'max-params': ['warn', 4],
      'max-nested-callbacks': ['error', 4],
      'sonarjs/cognitive-complexity': ['warn', 15],
      'sonarjs/no-nested-conditional': 'warn',
    },
  },
];
