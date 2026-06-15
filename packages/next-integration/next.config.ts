import type { NextConfig } from 'next'

import { withBlocksCore } from '../../next-config.blocks.mjs'

// Turbopack cannot handle .js imports when transpiling (and `extensionAlias` does not exist), so we strip the types here
// see https://github.com/vercel/next.js/issues/82945
// see https://github.com/vercel/next.js/discussions/32237
const nextConfig: NextConfig = withBlocksCore({
  cacheComponents: true,
  typescript: {
    ignoreBuildErrors: true,
  },
})

export default nextConfig
