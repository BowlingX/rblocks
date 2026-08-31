import react from '@vitejs/plugin-react-swc'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'

const mediainfoDir = dirname(
  createRequire(import.meta.url).resolve('mediainfo.js/package.json'),
)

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
    rollupOptions: {
      external: (id) => !id.startsWith('.') && !id.startsWith('/'),
      output: {
        entryFileNames: '[name].js',
      },
    },
    outDir: 'dist',
    emptyOutDir: false,
    ssr: true,
  },
})
