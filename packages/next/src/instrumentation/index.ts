import type { PathsInput } from '../paths.js'

import { resolvePaths } from '../paths.js'

export interface RegisterOptions {
  paths?: PathsInput
}

export function createRegister(options: RegisterOptions = {}) {
  return async function register() {
    if (process.env['NEXT_RUNTIME'] !== 'nodejs') return
    const [{ registerCacheInvalidations }, { parseEnv }] = await Promise.all([
      import('@rblocks/core/cms/cache-invalidation'),
      import('#env.js'),
    ])
    const env = parseEnv()
    const paths = resolvePaths(options.paths)
    registerCacheInvalidations({
      graphqlUrl: env.BLOCKS_GRAPHQL_URL,
      authUrl: env.BLOCKS_AUTH_URL,
      clientId: env.BLOCKS_OAUTH_CLIENT_ID,
      clientSecret: env.BLOCKS_OAUTH_CLIENT_SECRET,
      revalidateUrl: new URL(
        paths.revalidate,
        env.BLOCKS_INSTANCE_URL ??
          `http://127.0.0.1:${process.env['PORT'] ?? '3000'}`,
      ).href,
      revalidateSecret: env.BLOCKS_REVALIDATE_SECRET,
    })
  }
}
