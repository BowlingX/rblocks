import react from '@vitejs/plugin-react-swc'
import path from 'node:path'
import { defineConfig } from 'vite'

import { createFormatjsSwcPlugin } from '../../formatjs-plugin.ts'
import { nodeEntryAliases } from '../../vite-config.blocks.ts'

export default defineConfig({
  plugins: [react({ plugins: [createFormatjsSwcPlugin()] })],
  resolve: {
    alias: {
      ...nodeEntryAliases(path.resolve(import.meta.dirname, '../backend')),
      '@': path.resolve(import.meta.dirname, '../next-integration/src'),
    },
  },
})
