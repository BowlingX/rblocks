import type { Plugin } from 'vite'

import { config as loadEnvFiles } from '@dotenvx/dotenvx'
import react from '@vitejs/plugin-react-swc'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'

const mediainfoDir = dirname(
  createRequire(import.meta.url).resolve('mediainfo.js/package.json'),
)

/** Loads the env files for the Vite mode before the entry runs; under `vite-node --watch` an env edit re-runs the entry with the new values. */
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
  resolve: {
    alias: {
      'mediainfo.js': join(mediainfoDir, 'dist/esm/index.js'),
    },
  },
  build: {
    lib: {
      entry: { server: 'src/server-entry.ts', cli: 'src/cli-entry.ts' },
      formats: ['es'],
    },
    minify: false,
    sourcemap: true,
    rolldownOptions: {
      external: (id) =>
        !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('#'),
      output: {
        entryFileNames: '[name].js',
      },
    },
    ssr: true,
  },
})
