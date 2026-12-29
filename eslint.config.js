import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', '.wrangler'] },
  js.configs.recommended,
  {
    files: ['public/sw.js'],
    languageOptions: { globals: { caches: 'readonly', fetch: 'readonly', self: 'readonly' } },
  },
  tseslint.configs.strict,
  reactHooks.configs.flat.recommended,
);
