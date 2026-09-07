import { defineConfig } from 'vite'

import { nodeExternals } from '../../vite-config.blocks.ts'

export default defineConfig({
  build: {
    lib: { entry: { cli: 'src/cli.ts' }, formats: ['es'] },
    minify: false,
    sourcemap: false,
    rolldownOptions: {
      external: nodeExternals(['@rblocks/cli-kit']),
      output: { entryFileNames: '[name].js', banner: '#!/usr/bin/env node' },
    },
    ssr: true,
  },
})
