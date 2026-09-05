import type { NextConfig } from 'next'

import { createNextConfig } from '@rblocks/next/config'
import path from 'node:path'

import { withBlocksCore } from '../../next-config.blocks.mjs'

const nextConfig: NextConfig = withBlocksCore({
  ...createNextConfig({
    partialPrefetching: true,
    output: 'standalone',
    outputFileTracingRoot: path.join(__dirname, '../..'),
    typescript: {
      ignoreBuildErrors: true,
    },
  }),
  transpilePackages: ['@rblocks/next'],
})

export default nextConfig
