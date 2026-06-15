import type { NextConfig } from 'next'

import { withBlocksCore } from '../../next-config.blocks.mjs'

const nextConfig: NextConfig = withBlocksCore({
  typescript: {
    ignoreBuildErrors: true,
  },
})

export default nextConfig
