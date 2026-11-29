import js from "@eslint/js";
import tseslint from "typescript-eslint";
import astro from "eslint-plugin-astro";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default tseslint.config(
    { ignores: ["dist/", ".astro/", "node_modules/"] },
    js.configs.recommended,
    tseslint.configs.recommended,
    astro.configs.recommended,
    {
        files: ["**/*.{ts,tsx}"],
        plugins: { "react-hooks": reactHooks },
        rules: reactHooks.configs.recommended.rules,
    },
    {
        files: ["**/*.cjs"],
        languageOptions: { globals: globals.node },
        rules: { "@typescript-eslint/no-require-imports": "off" },
    },
    {
        files: ["*.mjs", "tests/**"],
        languageOptions: { globals: globals.node },
    },
);
