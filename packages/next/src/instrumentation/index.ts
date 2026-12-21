import type { Configuration } from '@vercel/otel'

import type { Env } from '#env.js'
import type { PathsInput } from '#paths.js'

import { resolvePaths } from '#paths.js'
import { isProductionBuild } from '#production-build.js'

export interface RegisterOptions {
  paths?: PathsInput
  /** Configure @vercel/otel, or false when the host application owns its SDK. */
  tracing?: Configuration | false
  /** Imports the module that calls `defineApp()`, such as `() => import('./rblocks')`, so the schema syncs when the server starts instead of with the first request that loads it. Skipped in development, where hot reloads would leave this copy of the app stale. */
  app?: () => Promise<unknown>
}

async function subscribeInvalidations(env: Env, revalidateUrl: string) {
  const { registerCacheInvalidations } =
    await import('@rblocks/core/cms/cache-invalidation')
  registerCacheInvalidations({
    graphqlUrl: env.BLOCKS_GRAPHQL_URL,
    authUrl: env.BLOCKS_AUTH_URL,
    resource: env.BLOCKS_BASE_URL,
    clientId: env.BLOCKS_OAUTH_CLIENT_ID,
    clientSecret: env.BLOCKS_OAUTH_CLIENT_SECRET,
    revalidateUrl,
    revalidateSecret: env.BLOCKS_REVALIDATE_SECRET,
  })
}

async function purgeCdnAfterStart() {
  const [{ cloudflareZone, purgeAfterStart, releaseRollout }, { SITE_TAG }] =
    await Promise.all([
      import('@rblocks/core/cdn'),
      import('#cache/site-tag.js'),
    ])
  const zone = cloudflareZone(SITE_TAG)
  if (!zone) return
  const release = process.env['NEXT_DEPLOYMENT_ID']
  await purgeAfterStart(zone, releaseRollout(zone.site, { release }))
}

async function loadApp(app: RegisterOptions['app']) {
  if (!app || process.env.NODE_ENV === 'development') return
  try {
    await app()
  } catch (error) {
    const { logger } = await import('@rblocks/core/logger')
    logger.error(
      { err: error },
      'Loading the app at startup failed; it loads again with the first request',
    )
  }
}

/** Starts rblocks in the Node.js runtime: telemetry, cache invalidation subscriptions and, outside development, the app. Import and call it from `register()` in `instrumentation.ts` inside `if (process.env.NEXT_RUNTIME === 'nodejs')`, so the Edge Runtime build leaves rblocks and the app out. */
export async function registerRblocks(options: RegisterOptions = {}) {
  if (process.env['NEXT_RUNTIME'] !== 'nodejs') return
  const [{ registerTelemetry }, { instanceUrl, parseEnv }] = await Promise.all([
    import('#instrumentation/telemetry.js'),
    import('#env.js'),
  ])
  const env = parseEnv()
  await registerTelemetry(env, options.tracing)
  if (env.BLOCKS_CACHE_INVALIDATION === 'on') {
    const { revalidate } = resolvePaths(options.paths)
    await subscribeInvalidations(
      env,
      new URL(revalidate, instanceUrl(env)).href,
    )
  }
  const purging = isProductionBuild() ? undefined : purgeCdnAfterStart()
  void loadApp(options.app)
  await purging
}
