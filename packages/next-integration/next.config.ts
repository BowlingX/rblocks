import type { NextConfig } from 'next'

import { withBlocksCore } from '../../next-config.blocks.mjs'

const nextConfig: NextConfig = withBlocksCore({
  cacheComponents: true,
  output: 'standalone',
  typescript: {
    ignoreBuildErrors: true,
  },
})

export default nextConfig
