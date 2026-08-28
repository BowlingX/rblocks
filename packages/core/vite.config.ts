import { readFileSync } from 'node:fs'
import path from 'node:path'
import { type Plugin, defineConfig } from 'vite'

import { defineLibConfig } from '../../vite-config.blocks.js'

const preamble = readFileSync(
  path.resolve(import.meta.dirname, 'src/preamble.css'),
  'utf-8',
).trim()

function emitCssPreamble(): Plugin {
  return {
    name: 'emit-css-preamble',
    enforce: 'post',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'style.css',
        source: `${preamble}\n`,
      })
    },
  }
}

export default defineConfig(({ mode }) =>
  defineLibConfig({
    dir: import.meta.dirname,
    mode,
    plugins: [emitCssPreamble()],
  }),
)
