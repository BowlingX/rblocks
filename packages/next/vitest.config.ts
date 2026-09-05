import path from 'node:path'

import { defineTestConfig } from '../../vitest-config.blocks.js'

export default defineTestConfig({
  dir: import.meta.dirname,
  thresholds: { lines: 95, statements: 95, functions: 95, branches: 90 },
  unit: { include: ['src/**/*.spec.{ts,tsx}'], environment: 'node' },
  resolve: {
    alias: {
      'server-only': path.join(
        import.meta.dirname,
        'src/__mocks__/server-only.ts',
      ),
    },
  },
})
