import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 86, statements: 85, functions: 85, branches: 76 },
  unit: { include: ['src/**/*.spec.ts'], environment: 'node' },
  storybook: true,
})
