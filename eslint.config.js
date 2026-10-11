const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  // Existing storage hooks hydrate local state in effects; changing that pattern is a separate refactor.
  { rules: { 'react-hooks/set-state-in-effect': 'off' } },
  { ignores: ['dist/**', 'coverage/**', 'ios/**', 'android/**'] },
]);
