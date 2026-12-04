import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";

export default [
  { ignores: ["dist", "node_modules"] },
  js.configs.recommended,
  react.configs.flat.recommended,
  react.configs.flat["jsx-runtime"],
  reactHooks.configs.flat.recommended,
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    settings: { react: { version: "detect" } },
    plugins: { "react-refresh": reactRefresh },
    rules: {
      // React Three Fiber uses three.js props (position, castShadow, ...) on lowercase elements
      "react/no-unknown-property": "off",
      // Components are untyped JS; PropTypes are not used in this project
      "react/prop-types": "off",
      // GSAP/R3F effects intentionally run on a narrower dependency list
      "react-hooks/exhaustive-deps": "off",
      // VideoCarousel intentionally maps over a ref array to render its indicators
      "react-hooks/refs": "off",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },
  {
    // Build tooling runs in Node (process.env etc.)
    files: ["vite.config.js", "tailwind.config.js", "postcss.config.js"],
    languageOptions: { globals: globals.node },
  },
];
