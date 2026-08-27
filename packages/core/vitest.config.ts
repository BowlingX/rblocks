// fallow-ignore-file code-duplication
// vitest boilerplate shared with packages/next-integration/vitest.config.ts

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import react from '@vitejs/plugin-react-swc'
import { playwright } from '@vitest/browser-playwright'
import path from 'node:path'
import { defineConfig } from 'vitest/config'

import { formatjsSwcPlugin } from '../../formatjs-plugin.js'

export default defineConfig({
  plugins: [react({ plugins: [formatjsSwcPlugin] })],
  test: {
    onUnhandledError(error) {
      if (error.message.includes('ResizeObserver loop')) return false
    },
    coverage: {
      reporter: ['text-summary', 'json', 'json-summary'],
      thresholds: {
        lines: 82,
        statements: 80,
        functions: 78,
        branches: 71,
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['**/*.spec.{ts,tsx}'],
          environment: 'jsdom',
          testTimeout: 15_000,
          setupFiles: [path.join(import.meta.dirname, 'vitest.setup.ts')],
        },
      },
      {
        extends: true,
        plugins: [
          storybookTest({
            configDir: path.join(import.meta.dirname, '.storybook'),
          }),
        ],
        test: {
          name: 'storybook',
          // Coverage-instrumented stories on a 4-core CI runner routinely take
          // several times their local wall time; retries keep a one-off browser
          // stall from failing the run while still reporting it as flaky.
          testTimeout: 30_000,
          retry: 2,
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
        },
      },
    ],
  },
})
