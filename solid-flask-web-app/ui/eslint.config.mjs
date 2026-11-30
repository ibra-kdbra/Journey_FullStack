import globals from "globals";
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import solid from "eslint-plugin-solid/configs/typescript";

export default [
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    ...solid,
    languageOptions: {
      globals: {
        ...globals.browser
      },
      parser: tseslint.parser,
      parserOptions: {
        project: "tsconfig.json",
      },
    },
  },
  {
    ignores: ["**/*.css"]
  }
];
