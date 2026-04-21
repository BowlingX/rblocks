import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // Turbopack cannot handle .js imports when transpiling (and `extensionAlias` does not exist), so we strip the types here
  // see https://github.com/vercel/next.js/issues/82945
  // see https://github.com/vercel/next.js/discussions/32237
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
}

export default nextConfig
