import { readFileSync } from 'node:fs'
import path from 'node:path'
import { type Plugin, defineConfig } from 'vite'

import { defineLibConfig } from '../../vite-config.blocks.js'
import { createFormatjsSwcPlugin } from './formatjs-plugin.js'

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

function cssImportStatements(chunkFileName: string, cssFiles: Set<string>) {
  const dir = path.dirname(chunkFileName)
  return [...cssFiles]
    .map((css) => {
      const rel = path.relative(dir, css).split(path.sep).join('/')
      return `import ${JSON.stringify(rel.startsWith('.') ? rel : `./${rel}`)};`
    })
    .join('\n')
}

function spliceMapLines(
  map: { mappings: string } | null | undefined,
  at: number,
  count: number,
) {
  if (!map?.mappings) return
  const lines = map.mappings.split(';')
  lines.splice(at, 0, ...Array.from({ length: count }, () => ''))
  map.mappings = lines.join(';')
}

function insertAfterPrologue(
  chunk: { code: string; map?: { mappings: string } | null },
  imports: string,
  importCount: number,
) {
  const prologue = chunk.code.match(/^(?:["'][^"']*["'];\s*)+/u)?.[0] ?? ''
  chunk.code = `${prologue}${imports}\n${chunk.code.slice(prologue.length)}`
  spliceMapLines(chunk.map, prologue.split('\n').length - 1, importCount)
}

function injectChunkCss(chunk: {
  fileName: string
  code: string
  map?: { mappings: string } | null
  viteMetadata?: { importedCss: Set<string> }
}) {
  const cssFiles = chunk.viteMetadata?.importedCss
  if (!cssFiles?.size) return
  insertAfterPrologue(
    chunk,
    cssImportStatements(chunk.fileName, cssFiles),
    cssFiles.size,
  )
}

function injectImportedCss(): Plugin {
  return {
    name: 'inject-imported-css',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk') injectChunkCss(chunk)
      }
    },
  }
}

export default defineConfig(({ mode }) =>
  defineLibConfig({
    dir: import.meta.dirname,
    swcPlugins: [
      createFormatjsSwcPlugin({ removeDefaultMessage: mode === 'lib' }),
    ],
    plugins: [emitCssPreamble(), injectImportedCss()],
  }),
)
