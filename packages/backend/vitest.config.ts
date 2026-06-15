import { defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: './vite-database-env.ts',
      maxWorkers: 1,
      include: ['__tests__/**/*.spec.ts'],
      testTimeout: 30_000,
    },
  }),
)
