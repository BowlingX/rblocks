import { createMDX } from 'fumadocs-mdx/next'

import { withBlocksCore } from '../../next-config.blocks.mjs'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = withBlocksCore({
  output: 'export',
  trailingSlash: true,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  images: { unoptimized: true },
  reactStrictMode: true,
  serverExternalPackages: ['typescript', '@takumi-rs'],
  typescript: {
    ignoreBuildErrors: true,
  },
})

export default withMDX(config)
