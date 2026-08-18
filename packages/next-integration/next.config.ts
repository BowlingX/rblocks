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
  cacheLife: {
    'cms-unreachable': { revalidate: 5 },
    'cms-absent': { revalidate: 60 },
    'cms-degraded': { revalidate: 30 },
  },
  partialPrefetching: true,
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  typescript: {
    ignoreBuildErrors: true,
  },
})

export default nextConfig
