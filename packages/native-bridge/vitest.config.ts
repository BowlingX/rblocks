import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 90, statements: 90, functions: 90, branches: 85 },
  unit: { include: ['src/**/*.spec.ts'], environment: 'node' },
  storybook: true,
})
