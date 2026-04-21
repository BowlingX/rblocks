import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  turbopack: {
    rules: {
      '*.ts': [
        {
          loaders: ['../../dev-import-loader.mjs'],
        },
      ],
      '*.tsx': [
        {
          loaders: ['../../dev-import-loader.mjs'],
        },
      ],
    },
  },
  transpilePackages: ['@rblocks/core'],
  serverExternalPackages: ['typescript', 'twoslash', '@takumi-rs'],
  rewrites() {
    return [
      {
        source: '/docs/:path*.mdx',
        destination: '/llms.mdx/docs/:path*',
      },
    ]
  },
}

export default withMDX(config)
