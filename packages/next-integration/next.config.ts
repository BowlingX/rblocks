import type { NextConfig } from 'next'

import { createNextConfig } from '@rblocks/next/config'
import path from 'node:path'

import { withBlocksCore } from '../../next-config.blocks.mjs'

const nextConfig: NextConfig = withBlocksCore({
  ...createNextConfig({
    ...(process.env['RBLOCKS_E2E'] === '1'
      ? {
          distDir: '.next-e2e',
          productionBrowserSourceMaps:
            process.env['RBLOCKS_E2E_COVERAGE'] === '1',
          experimental: { testProxy: true },
        }
      : {}),
    ...(process.env['DEVICE_HOST']
      ? { allowedDevOrigins: [process.env['DEVICE_HOST']] }
      : {}),
    output: process.env['RBLOCKS_E2E'] === '1' ? undefined : 'standalone',
    outputFileTracingRoot: path.join(__dirname, '../..'),
    typescript: {
      ignoreBuildErrors: true,
    },
  }),
  transpilePackages: ['@rblocks/next'],
})

export default nextConfig
