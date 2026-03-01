import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import type { Plugin } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

const dirname =
  typeof __dirname !== 'undefined'
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

const coreDir = path.resolve(dirname, '../core');

function resolveHashImports(): Plugin {
  return {
    name: 'resolve-core-hash-imports',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!source.startsWith('#') || !importer?.includes(coreDir)) return null;

      const bare = source.slice(1);

      if (bare.endsWith('.ts') || bare.endsWith('.tsx')) {
        const resolved = path.join(coreDir, 'src', bare);
        if (fs.existsSync(resolved)) return resolved;
      }

      const indexPath = path.join(coreDir, 'src', bare, 'index.ts');
      if (fs.existsSync(indexPath)) return indexPath;

      return null;
    },
  };
}

export default defineConfig({
  plugins: [tsconfigPaths(), resolveHashImports()],
  resolve: {
    conditions: ['development'],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['**/*.spec.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: [path.join(dirname, 'vitest.setup.ts')],
        },
      },
      {
        extends: true,
        plugins: [
          storybookTest({ configDir: path.join(dirname, '.storybook') }),
        ],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            instances: [
              {
                browser: 'chromium',
              },
            ],
            provider: playwright(),
          },
          setupFiles: ['.storybook/vitest.setup.ts'],
        },
      },
    ],
  },
});
