import type { Plugin } from 'vite'

import { config as loadEnvFiles } from '@dotenvx/dotenvx'
import react from '@vitejs/plugin-react-swc'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'

import { nodeExternals } from '../../vite-config.blocks.ts'

const resolvePackage = createRequire(import.meta.url).resolve

const mediainfoDir = dirname(resolvePackage('mediainfo.js/package.json'))

/** vite-node can only externalize what Node itself could import; these ship an ESM `module` entry it cannot, so resolve them the way Node does. */
const nodeEntryAliases = {
  'mediainfo.js': join(mediainfoDir, 'dist/esm/index.js'),
  '@aws-sdk/client-s3': resolvePackage('@aws-sdk/client-s3'),
  '@aws-sdk/s3-request-presigner': resolvePackage(
    '@aws-sdk/s3-request-presigner',
  ),
}

function dotenvReload(): Plugin {
  return {
    name: 'dotenv-reload',
    apply: (_, { command, mode }) => command === 'serve' && mode !== 'test',
    config: () => ({ envDir: false }),
    configureServer(server) {
      const { mode, root } = server.config
      const options = {
        path: [`.env.${mode}.local`, `.env.${mode}`, '.env.local', '.env'].map(
          (file) => join(root, file),
        ),
        ignore: ['MISSING_ENV_FILE'],
      }
      loadEnvFiles(options)
      let timer: NodeJS.Timeout | undefined
      server.watcher.on('change', (file) => {
        if (!options.path.includes(file)) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          const values: Record<string, string> = {}
          loadEnvFiles({ ...options, processEnv: values })
          Object.assign(process.env, values)
          server.environments.ssr.hot.send({ type: 'full-reload', path: '*' })
        }, 100)
      })
    },
  }
}

export default defineConfig({
  plugins: [
    react({
      plugins: [
        [
          '@swc/plugin-formatjs',
          {
            idInterpolationPattern: '[sha512:contenthash:base64:6]',
            ast: true,
          },
        ],
      ],
    }),
    dotenvReload(),
  ],
  resolve: { alias: nodeEntryAliases },
  build: {
    lib: {
      entry: { server: 'src/server-entry.ts', cli: 'src/cli-entry.ts' },
      formats: ['es'],
    },
    minify: false,
    sourcemap: true,
    rolldownOptions: {
      external: nodeExternals(['@rblocks/cli-kit']),
      output: {
        entryFileNames: '[name].js',
      },
    },
    ssr: true,
  },
})
