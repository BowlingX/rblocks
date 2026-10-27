import type { NextConfig } from 'next'

import type { PathsInput } from '../paths.js'

import { CACHE_LIFE } from '../cache-life.js'
import { PROTECTED_RESOURCE_WELL_KNOWN, resolvePaths } from '../paths.js'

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
        beforeFiles: [
          {
            source: `${PROTECTED_RESOURCE_WELL_KNOWN}/:path*`,
            destination: `${paths.protectedResource}/:path*`,
          },
          ...user.beforeFiles,
        ],
      }
    },
  }
}
