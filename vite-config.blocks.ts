import type { Plugin, Rolldown, UserConfig } from 'vite'

import react from '@vitejs/plugin-react-swc'
import { msw } from 'msw/vite'
import { globSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import preserveDirectives from 'rollup-preserve-directives'
import { defaultClientConditions, mergeConfig } from 'vite'

import { createFormatjsSwcPlugin } from './formatjs-plugin.js'
import tsconfigLib from './tsconfig.lib.json' with { type: 'json' }

interface LibConfigOptions {
  /** Package directory holding `src/`. */
  dir: string
  /** Vite mode; the lib build strips formatjs default messages. */
  mode?: string
  plugins?: Plugin[]
}

const ENTRY_EXCLUDE = ['**/*.d.ts', ...tsconfigLib.exclude]

const CSS_TARGET = ['chrome147']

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

function realpathOrNull(file: string) {
  try {
    return realpathSync(file)
  } catch {
    return null
  }
}

/** Ships only `name` and `version` when the package imports its own manifest. */
function packageJsonSubset(dir: string): Plugin {
  const manifest = realpathSync(path.join(dir, 'package.json'))
  return {
    name: 'package-json-subset',
    enforce: 'pre',
    transform: {
      filter: { id: /package\.json(?:\?.*)?$/u },
      handler(code, id) {
        if (realpathOrNull(id.split('?')[0] ?? id) !== manifest) return null
        const { name, version } = JSON.parse(code) as {
          name: string
          version: string
        }
        return JSON.stringify({ name, version })
      },
    },
  }
}

const require = createRequire(import.meta.url)

/** Rewrites `graphql()` calls against this package's codegen output; only the lib build wants that. */
const GRAPHQL_CODEGEN_SWC_PLUGIN: [string, Record<string, unknown>] = [
  require.resolve('@swc-contrib/plugin-graphql-codegen-client-preset'),
  { artifactDirectory: './src/gql', gqlTagName: 'graphql' },
]

function isDocumentNode(value: unknown) {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { kind?: unknown }).kind === 'Document'
  )
}

async function evaluateModule(code: string) {
  const url = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  return (await import(url)) as Record<string, unknown>
}

function isDocumentsChunk(
  entry: Rolldown.OutputBundle[string],
): entry is Rolldown.OutputChunk {
  return (
    entry.type === 'chunk' &&
    (entry.facadeModuleId?.endsWith('/src/gql/graphql.ts') ?? false)
  )
}

async function documentExports(chunk: Rolldown.OutputChunk) {
  const exports = Object.entries(await evaluateModule(chunk.code))
  const invalid = exports.find(([, value]) => !isDocumentNode(value))
  if (invalid) {
    throw new Error(
      `${chunk.fileName}: export \`${invalid[0]}\` is not a document`,
    )
  }
  return exports
}

/** Emits each codegen document as its own module behind a re-export barrel, so bundlers ship only the documents a chunk imports. */
function splitGraphqlDocuments(): Plugin {
  return {
    name: 'split-graphql-documents',
    enforce: 'post',
    async generateBundle(_, bundle) {
      const chunk = Object.values(bundle).find((entry) =>
        isDocumentsChunk(entry),
      )
      if (!chunk) return
      const dir = path.posix.dirname(chunk.fileName)
      const exports = await documentExports(chunk)
      for (const [name, value] of exports) {
        this.emitFile({
          type: 'asset',
          fileName: `${dir}/documents/${name}.js`,
          source: `export const ${name} = ${JSON.stringify(value)};\n`,
        })
      }
      chunk.code = exports
        .map(([name]) => `export { ${name} } from './documents/${name}.js';\n`)
        .join('')
      chunk.map = null
      delete bundle[`${chunk.fileName}.map`]
    },
  }
}

/** vite-node can only externalize what Node itself could import; these ship an ESM `module` entry it cannot, so resolve them the way Node does from `packageDir`. */
export function nodeEntryAliases(packageDir: string) {
  const resolvePackage = createRequire(
    path.join(packageDir, 'package.json'),
  ).resolve
  const mediainfoDir = path.dirname(resolvePackage('mediainfo.js/package.json'))
  return {
    'mediainfo.js': path.join(mediainfoDir, 'dist/esm/index.js'),
    '@aws-sdk/client-s3': resolvePackage('@aws-sdk/client-s3'),
    '@aws-sdk/s3-request-presigner': resolvePackage(
      '@aws-sdk/s3-request-presigner',
    ),
  }
}

/** Shared lib build: one ES module per source file, externals kept, formatjs ids and CSS imports attached. */
export function nodeExternals(bundled: string[] = []) {
  return (id: string) =>
    !id.startsWith('.') &&
    !id.startsWith('/') &&
    !id.startsWith('#') &&
    !bundled.includes(id)
}

/**
 * Static Storybook builds resolve workspace sources like dev mode does and take the lib CSS target, since Storybook forwards only `build.target`.
 * The msw plugin serves and emits the Storybooks' `mockServiceWorker.js`.
 */
export function storybookViteFinal(config: UserConfig) {
  return mergeConfig(config, {
    plugins: [msw({ mode: 'worker-only' })],
    resolve: { conditions: ['development', ...defaultClientConditions] },
    build: { cssTarget: CSS_TARGET },
  })
}

export function defineLibConfig({
  dir,
  mode,
  plugins = [],
}: LibConfigOptions): UserConfig {
  const lib = mode === 'lib'
  return {
    plugins: [
      react({
        plugins: [
          createFormatjsSwcPlugin({ removeDefaultMessage: lib }),
          ...(lib ? [GRAPHQL_CODEGEN_SWC_PLUGIN] : []),
        ],
      }),
      ...(lib
        ? [
            preserveDirectives() as Plugin,
            injectImportedCss(),
            packageJsonSubset(dir),
            splitGraphqlDocuments(),
          ]
        : []),
      ...plugins,
    ],
    publicDir: lib ? false : undefined,
    build: {
      // vite does not support browserslist - so we have to manually target
      // For now we target the latest versions - to be checked before launching possibly
      target: ['es2026'],
      // Note: These targets seem also to be forwarded to lightningcss
      cssTarget: CSS_TARGET,
      lib: { entry: libEntries(dir), formats: ['es'] },
      cssCodeSplit: true,
      minify: false,
      cssMinify: 'lightningcss',
      sourcemap: true,
      rolldownOptions: {
        external: (id) =>
          id !== '#package.json' &&
          !/^[./]/u.test(id) &&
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
