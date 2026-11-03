import type { NextConfig } from 'next'

import type { Paths, PathsInput } from '../paths.js'

import { CACHE_LIFE } from '../cache-life.js'
import { WELL_KNOWN_REWRITES, resolvePaths } from '../paths.js'

export interface NextConfigOptions {
  paths?: PathsInput
}

type RewriteResult = Awaited<ReturnType<NonNullable<NextConfig['rewrites']>>>
type Rewrite = Extract<RewriteResult, unknown[]>[number]

interface RewriteRules {
  beforeFiles: Rewrite[]
  afterFiles: Rewrite[]
  fallback: Rewrite[]
}

async function userRewrites(config: NextConfig): Promise<RewriteRules> {
  const value = await config.rewrites?.()
  if (!value) return { beforeFiles: [], afterFiles: [], fallback: [] }
  if (Array.isArray(value))
    return { beforeFiles: [], afterFiles: value, fallback: [] }
  return {
    beforeFiles: value.beforeFiles ?? [],
    afterFiles: value.afterFiles ?? [],
    fallback: value.fallback ?? [],
  }
}

function wellKnownRewrites(paths: Paths): Rewrite[] {
  return WELL_KNOWN_REWRITES.map(({ source, target, nested }) =>
    nested
      ? { source: `${source}/:path*`, destination: `${paths[target]}/:path*` }
      : { source, destination: paths[target] },
  )
}

export function createNextConfig(
  config: NextConfig = {},
  options: NextConfigOptions = {},
): NextConfig {
  const paths = resolvePaths(options.paths)
  return {
    partialPrefetching: true,
    ...config,
    cacheComponents: true,
    serverExternalPackages: [
      ...(config.serverExternalPackages ?? []),
      'ioredis',
    ],
    cacheLife: { ...CACHE_LIFE, ...config.cacheLife },
    rewrites: async () => {
      const user = await userRewrites(config)
      return {
        ...user,
        beforeFiles: [...wellKnownRewrites(paths), ...user.beforeFiles],
      }
    },
  }
}
