import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 80, statements: 80, functions: 80, branches: 70 },
  unit: { include: ['src/**/*.spec.ts'], environment: 'node' },
})
