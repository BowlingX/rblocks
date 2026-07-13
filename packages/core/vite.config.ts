import react from '@vitejs/plugin-react-swc'
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import preserveDirectives from 'rollup-preserve-directives'
import { type Plugin, defineConfig } from 'vite'

import { formatjsSwcPlugin } from './formatjs-plugin.js'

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
  plugins: [
    react({ plugins: [formatjsSwcPlugin] }),
    preserveDirectives() as Plugin,
    prependCssPreamble(),
  ],
  build: {
    // vite does not support browserslist - so we have to manually target
    // For now we target the latest versions - to be checked before launching possibly
    target: ['es2026'],
    // Note: These targets seem also to be forwarded to lightningcss
    cssTarget: ['chrome147'],
    lib: { entry: entries, formats: ['es'] },
    cssCodeSplit: false,
    minify: false,
    cssMinify: 'lightningcss',
    sourcemap: true,
    rollupOptions: {
      external: (id) =>
        !id.startsWith('.') &&
        !id.startsWith('/') &&
        // include local `.module.scss` files
        !(id.startsWith('#') && id.endsWith('.module.css')),
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '_shared/[name]-[hash].js',
        assetFileNames: 'style.css',
      },
    },
    outDir: 'dist',
    emptyOutDir: false,
  },
})
