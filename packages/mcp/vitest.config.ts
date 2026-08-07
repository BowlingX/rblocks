import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'node',
    coverage: {
      reporter: ['text-summary', 'json', 'json-summary'],
      thresholds: {
        lines: 77,
        statements: 76,
        functions: 75,
        branches: 69,
      },
    },
  },
})
