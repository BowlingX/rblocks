import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import preserveDirectives from 'rollup-preserve-directives'
import { defineConfig, type Plugin } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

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
    path.relative('src', file).replace(/\.tsx?$/, ''),
    path.resolve(__dirname, file),
  ]),
)

const preamble = readFileSync(
  path.resolve(__dirname, 'src/preamble.css'),
  'utf-8',
).trim()

// CSS minification strips the @layer order declaration from blocks.module.css,
// so we re-inject it (along with the license header) from src/preamble.css after minification.
function prependCssPreamble(): Plugin {
  return {
    name: 'prepend-css-preamble',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const asset of Object.values(bundle)) {
        if (asset.type === 'asset' && asset.fileName.endsWith('.css')) {
          asset.source = `${preamble}\n${asset.source}`
        }
      }
    },
  }
}

export default defineConfig({
  plugins: [preserveDirectives() as Plugin, prependCssPreamble()],
  build: {
    lib: { entry: entries, formats: ['es'] },
    cssCodeSplit: false,
    cssMinify: 'lightningcss',
    minify: false,
    rollupOptions: {
      external: (id) => !id.startsWith('.') && !id.startsWith('/'),
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '_shared/[name]-[hash].js',
        assetFileNames: 'style.css',
      },
      onwarn(warning, warn) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return
        warn(warning)
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
})
