import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: './vite-database-env.ts',
    maxWorkers: 1,
    include: ['__tests__/**/*.spec.ts'],
    testTimeout: 30_000,
  },
})
