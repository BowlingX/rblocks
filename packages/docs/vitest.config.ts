import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 60, statements: 60, functions: 60, branches: 60 },
  unit: {
    include: ['scripts/**/*.spec.mts', 'src/**/*.spec.ts'],
    environment: 'node',
  },
})
