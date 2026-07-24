import react from '@vitejs/plugin-react-swc'
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import preserveDirectives from 'rollup-preserve-directives'
import { type Plugin, defineConfig } from 'vite'

import { createFormatjsSwcPlugin } from './formatjs-plugin.js'

const entries = Object.fromEntries(
  globSync('src/**/*.{ts,tsx}', {
    cwd: __dirname,
    exclude: [
      '**/*.d.ts',
      '**/*.stories.*',
      '**/*.story-fixtures.*',
      '**/*.spec.*',
      '**/*.test.*',
      '**/__tests__/**',
    ],
  }).map((file) => [
    path.relative('src', file).replace(/\.tsx?$/u, ''),
    path.resolve(import.meta.dirname, file),
  ]),
)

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

export default defineConfig(({ mode }) => ({
  plugins: [
    react({
      plugins: [
        createFormatjsSwcPlugin({ removeDefaultMessage: mode === 'lib' }),
      ],
    }),
    preserveDirectives() as Plugin,
    emitCssPreamble(),
    injectImportedCss(),
  ],
  build: {
    // vite does not support browserslist - so we have to manually target
    // For now we target the latest versions - to be checked before launching possibly
    target: ['es2026'],
    // Note: These targets seem also to be forwarded to lightningcss
    cssTarget: ['chrome147'],
    lib: { entry: entries, formats: ['es'] },
    cssCodeSplit: true,
    minify: false,
    cssMinify: 'lightningcss',
    sourcemap: true,
    rolldownOptions: {
      external: (id) =>
        !id.startsWith('.') &&
        !id.startsWith('/') &&
        // include local `.module.scss` files
        !(id.startsWith('#') && id.endsWith('.module.css')),
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '_shared/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
    outDir: 'dist',
    emptyOutDir: false,
  },
}))
