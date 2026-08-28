import path from 'node:path'

import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 82, statements: 80, functions: 78, branches: 71 },
  unit: {
    include: ['**/*.spec.{ts,tsx}'],
    environment: 'jsdom',
    testTimeout: 15_000,
    setupFiles: [path.join(import.meta.dirname, 'vitest.setup.ts')],
    intl: true,
  },
  storybook: true,
})
