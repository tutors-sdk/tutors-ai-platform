import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { COMMAND_LINES, PUBLISHED } from './scripts/lib/packages.ts';

/**
 * What no published package may touch (docs/adr/0009): it runs in a WebView as well as in Node, and
 * its host reads the environment and owns the network. check-boundaries.ts holds the imports.
 */
const NETWORK = 'embeddable-no-node: take a fetch as an argument, as OllamaLanguageModel does, and test with a fake one.';
const ENVIRONMENT = 'packages-never-compose: take the value as an argument and let the host read its environment.';
const NODE_GLOBAL = 'embeddable-no-node: use a web standard (Uint8Array, TextEncoder, crypto.subtle), or put the code in an app.';
const HOST_GLOBALS = [
  { name: 'process', message: ENVIRONMENT },
  { name: 'Deno', message: ENVIRONMENT },
  ...['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({ name, message: NETWORK })),
  ...['Buffer', 'require', '__dirname', '__filename'].map((name) => ({ name, message: NODE_GLOBAL })),
];

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/out/**', '**/.stryker-tmp/**', '**/reports/**', '**/fixtures/boundaries/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { console: 'readonly', process: 'readonly', URL: 'readonly' } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: PUBLISHED.map((dir) => `${dir}/src/**/*.ts`),
    ignores: COMMAND_LINES,
    rules: {
      'no-restricted-globals': ['error', ...HOST_GLOBALS],
      'no-restricted-properties': ['error', { object: 'globalThis', property: 'process', message: ENVIRONMENT }, { object: 'globalThis', property: 'fetch', message: NETWORK }],
      'no-restricted-syntax': ['error', { selector: "MemberExpression[object.type='MetaProperty'][property.name='env']", message: ENVIRONMENT }],
    },
  },
  {
    // Core must stay framework-free too: no timers and no page.
    files: ['packages/core/src/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...HOST_GLOBALS,
        ...['setTimeout', 'setInterval'].map((name) => ({ name, message: 'core waits through a port or not at all: put the timer in an adapter.' })),
        ...['window', 'document'].map((name) => ({ name, message: 'core draws nothing: put the page in the host.' })),
      ],
    },
  },
);
