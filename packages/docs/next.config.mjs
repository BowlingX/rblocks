import { createMDX } from 'fumadocs-mdx/next'

import { withBlocksCore } from '../../next-config.blocks.mjs'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = withBlocksCore({
  reactStrictMode: true,
  serverExternalPackages: ['typescript', 'twoslash', '@takumi-rs'],
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    useTypeScriptCli: false,
  },
  rewrites() {
    return [
      {
        source: '/docs/:path*.mdx',
        destination: '/llms.mdx/docs/:path*',
      },
    ]
  },
})

export default withMDX(config)
