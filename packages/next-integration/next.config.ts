import type { NextConfig } from 'next'

import path from 'node:path'

import { withBlocksCore } from '../../next-config.blocks.mjs'
import { HOME_SLUG } from './src/lib/cms/routing'

const nextConfig: NextConfig = withBlocksCore({
  redirects: () =>
    Promise.resolve([
      { source: `/${HOME_SLUG}`, destination: '/', permanent: true },
    ]),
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
