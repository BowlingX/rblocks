import { serwist } from '@serwist/next/config'
import { readFileSync } from 'node:fs'

const buildId = readFileSync('.next/BUILD_ID', 'utf8').trim()

export default serwist({
  swSrc: 'src/sw.ts',
  swDest: 'public/sw.js',
  globPatterns: ['public/rblocks/editor/**'],
  precachePrerendered: false,
  esbuildOptions: { banner: { js: `// build ${buildId}` } },
})
