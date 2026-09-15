import { availableParallelism } from 'node:os'
import { defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config.js'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      globalSetup: './vitest.global-setup.ts',
      environment: './vite-database-env.ts',
      pool: 'forks',
      maxWorkers: Math.min(8, Math.max(1, availableParallelism() - 1)),
      include: ['__tests__/**/*.spec.ts'],
      fsModuleCache: true,
      testTimeout: 30_000,
      teardownTimeout: 30_000,
      coverage: {
        reporter: ['text-summary', 'json', 'json-summary'],
        thresholds: {
          lines: 83,
          statements: 81,
          functions: 84,
          branches: 68,
        },
      },
    },
  }),
)
