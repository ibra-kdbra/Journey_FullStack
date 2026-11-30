module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs', 'node_modules'],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  settings: { react: { version: '18.2' } },
  plugins: ['react-refresh'],
  rules: {
    // React Three Fiber uses three.js props (position, castShadow, ...) on lowercase elements
    'react/no-unknown-property': 'off',
    // Components are untyped JS; PropTypes are not used in this project
    'react/prop-types': 'off',
    // GSAP/R3F effects intentionally run on a narrower dependency list
    'react-hooks/exhaustive-deps': 'off',
    'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
  },
}
