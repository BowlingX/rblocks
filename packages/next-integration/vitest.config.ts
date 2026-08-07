import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  test: {
    include: ['**/*.spec.{ts,tsx}'],
    environment: 'jsdom',
    coverage: {
      reporter: ['text-summary', 'json', 'json-summary'],
      thresholds: {
        lines: 91,
        statements: 92,
        functions: 84,
        branches: 77,
      },
    },
  },
})
