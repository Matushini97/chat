// START_MODULE_CONTRACT
//   ID: M-ROOT-ESLINT-CONFIG
//   PURPOSE: ESLint для файлов в корне репозитория (e2e-тесты, playwright.config)
//   SCOPE: TypeScript-правила для Playwright без правил workspace-пакетов
//   DEPENDS: none
//   ROLE: CONFIG
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'

export default tseslint.config(
  { ignores: ['node_modules/**', 'dist/**', 'test-results/**', 'playwright-report/**', 'backend/**', 'frontend/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: {
        console: 'readonly',
        fetch: 'readonly',
        process: 'readonly',
        localStorage: 'readonly',
        document: 'readonly',
        window: 'readonly',
        crypto: 'readonly',
        URLSearchParams: 'readonly',
        setTimeout: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
)
