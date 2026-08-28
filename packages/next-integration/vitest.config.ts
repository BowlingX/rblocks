import path from 'node:path'

import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 91, statements: 92, functions: 84, branches: 77 },
  unit: { include: ['**/*.spec.{ts,tsx}'], environment: 'jsdom' },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
})
