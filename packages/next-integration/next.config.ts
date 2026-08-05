import type { NextConfig } from 'next'

import path from 'node:path'

import { withBlocksCore } from '../../next-config.blocks.mjs'

const nextConfig: NextConfig = withBlocksCore({
  transpilePackages: ['@rblocks/mcp'],
  cacheComponents: true,
  partialPrefetching: true,
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  typescript: {
    ignoreBuildErrors: true,
  },
})

export default nextConfig
