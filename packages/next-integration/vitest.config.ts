import path from 'node:path'

import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 95, statements: 95, functions: 95, branches: 85 },
  unit: {
    include: ['src/**/*.spec.{ts,tsx}'],
    environment: 'jsdom',
    intl: true,
  },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
})
