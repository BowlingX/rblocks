import react from '@vitejs/plugin-react-swc'
import { globSync } from 'node:fs'
import path from 'node:path'
import preserveDirectives from 'rollup-preserve-directives'
import type { Plugin, UserConfig } from 'vite'

import { createFormatjsSwcPlugin } from './formatjs-plugin.js'

type SwcPlugin = [string, Record<string, unknown>]

interface LibConfigOptions {
  /** Package directory holding `src/`. */
  dir: string
  /** Vite mode; the lib build strips formatjs default messages. */
  mode?: string
  swcPlugins?: SwcPlugin[]
  plugins?: Plugin[]
}

const ENTRY_EXCLUDE = [
  '**/*.d.ts',
  '**/*.stories.*',
  '**/*.story-fixtures.*',
  '**/*.spec.*',
  '**/*.test.*',
  '**/__tests__/**',
  '**/__fixtures__/**',
]

function libEntries(dir: string) {
  return Object.fromEntries(
    globSync('src/**/*.{ts,tsx}', { cwd: dir, exclude: ENTRY_EXCLUDE }).map(
      (file) => [
        path.relative('src', file).replace(/\.tsx?$/u, ''),
        path.resolve(dir, file),
      ],
    ),
  )
}

/** Shared lib build: one ES module per source file, deps and `#` imports external, formatjs ids injected, codegen documents tree-shakeable. */
export function defineLibConfig({
  dir,
  mode,
  swcPlugins = [],
  plugins = [],
}: LibConfigOptions): UserConfig {
  return {
    plugins: [
      react({
        plugins: [
          createFormatjsSwcPlugin({ removeDefaultMessage: mode === 'lib' }),
          ...swcPlugins,
          [
            '@swc-contrib/plugin-graphql-codegen-client-preset',
            { artifactDirectory: './src/gql', gqlTagName: 'graphql' },
          ],
        ],
      }),
      preserveDirectives() as Plugin,
      ...plugins,
    ],
    build: {
      // vite does not support browserslist - so we have to manually target
      // For now we target the latest versions - to be checked before launching possibly
      target: ['es2026'],
      // Note: These targets seem also to be forwarded to lightningcss
      cssTarget: ['chrome147'],
      lib: { entry: libEntries(dir), formats: ['es'] },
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
  }
}
