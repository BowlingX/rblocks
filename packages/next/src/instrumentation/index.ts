import type { Configuration } from '@vercel/otel'

import type { PathsInput } from '#paths.js'

import { resolvePaths } from '#paths.js'

export interface RegisterOptions {
  paths?: PathsInput
  /** Configure @vercel/otel, or false when the host application owns its SDK. */
  tracing?: Configuration | false
}

export function createRegister(options: RegisterOptions = {}) {
  return async function register() {
    if (process.env['NEXT_RUNTIME'] !== 'nodejs') return
    const [{ registerTelemetry }, { instanceUrl, parseEnv }] =
      await Promise.all([
        import('#instrumentation/telemetry.js'),
        import('#env.js'),
      ])
    const env = parseEnv()
    await registerTelemetry(env, options.tracing)
    if (env.BLOCKS_CACHE_INVALIDATION === 'off') return
    const { registerCacheInvalidations } =
      await import('@rblocks/core/cms/cache-invalidation')
    const paths = resolvePaths(options.paths)
    registerCacheInvalidations({
      graphqlUrl: env.BLOCKS_GRAPHQL_URL,
      authUrl: env.BLOCKS_AUTH_URL,
      resource: env.BLOCKS_BASE_URL,
      clientId: env.BLOCKS_OAUTH_CLIENT_ID,
      clientSecret: env.BLOCKS_OAUTH_CLIENT_SECRET,
      revalidateUrl: new URL(paths.revalidate, instanceUrl(env)).href,
      revalidateSecret: env.BLOCKS_REVALIDATE_SECRET,
    })
  }
}
