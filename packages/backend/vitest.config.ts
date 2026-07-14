import { defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      globalSetup: './vitest.global-setup.ts',
      environment: './vite-database-env.ts',
      maxWorkers: 2,
      include: ['__tests__/**/*.spec.ts'],
      testTimeout: 30_000,
    },
  }),
)
