import tseslint from 'typescript-eslint'
import globals from 'globals'

/**
 * Flat config (ESLint 10 reads nothing else). typescript-eslint's recommended
 * set; the findings that are demo-code style rather than defects are
 * downgraded to warnings below so `npm run lint` gates on real problems.
 *
 * typescript-eslint peers `typescript <6.1`, so this project is held at
 * TypeScript ^6 (see docs/ENGINEERING.md, "typescript" hold).
 */
export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'public/**', 'migrations/**', 'seeders/**', 'models/**', 'config/**', 'eslint.config.mjs'],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Tests stub model statics and loosely typed responses.
    files: ['test/**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    languageOptions: { globals: { ...globals.node } },
  },
)
