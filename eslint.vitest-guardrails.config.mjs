import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';
import i18next from 'eslint-plugin-i18next';
import reactEffectPlugin from 'eslint-plugin-react-you-might-not-need-an-effect';
import testingLibrary from 'eslint-plugin-testing-library';

export default [
  {
    ignores: ['**/node_modules/**', 'playwright/**'],
  },
  {
    // Test-only rules stay separate because eslint.guardrails.config.mjs excludes test files.
    files: [
      'frontend/**/*.{test,spec}.{ts,tsx}',
      'platform/**/*.{test,spec}.{ts,tsx}',
      'framework/**/*.{test,spec}.{ts,tsx}',
    ],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      '@vitest': vitest,
      'testing-library': testingLibrary,
      i18next,
      'react-you-might-not-need-an-effect': reactEffectPlugin,
    },
    rules: {
      ...reactEffectPlugin.configs.recommended.rules,
      'react-you-might-not-need-an-effect/no-reset-all-state-on-prop-change': 'error',
      'react-you-might-not-need-an-effect/no-external-store-subscription': 'error',
      'react-you-might-not-need-an-effect/no-adjust-state-on-prop-change': 'error',
      'react-you-might-not-need-an-effect/no-chain-state-updates': 'error',
      'react-you-might-not-need-an-effect/no-derived-state': 'error',
      'react-you-might-not-need-an-effect/no-initialize-state': 'error',
      'react-you-might-not-need-an-effect/no-pass-data-to-parent': 'error',
      'react-you-might-not-need-an-effect/no-pass-live-state-to-parent': 'error',
      'i18next/no-literal-string': 'off',
      '@vitest/expect-expect': [
        'warn',
        {
          assertFunctionNames: [
            'expect',
            'expectResults',
            'expectBreadcrumbs',
            'expectAboutDialogAbsent',
          ],
        },
      ],
      '@vitest/no-identical-title': 'warn',
      'testing-library/no-debugging-utils': 'error',
      'testing-library/prefer-user-event': 'warn',
      'testing-library/no-node-access': 'warn',
    },
  },
];
