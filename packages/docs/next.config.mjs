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
  redirects() {
    return [
      {
        source: '/docs',
        destination: '/',
        permanent: true,
      },
      {
        source: '/docs/:path+',
        destination: '/:path+',
        permanent: true,
      },
    ]
  },
  rewrites() {
    return [
      // Must precede the catch-all, which would match this too.
      {
        source: '/index.mdx',
        destination: '/llms.mdx',
      },
      {
        source: '/:path*.mdx',
        destination: '/llms.mdx/:path*',
      },
    ]
  },
})

export default withMDX(config)
