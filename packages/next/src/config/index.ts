import type { NextConfig } from 'next'

import type { PathsInput } from '../paths.js'

import { PROTECTED_RESOURCE_WELL_KNOWN, resolvePaths } from '../paths.js'
import { DEFAULT_HOME_SLUG } from '../routing.js'

export const CACHE_LIFE = {
  'cms-unreachable': { revalidate: 5 },
  'cms-absent': { revalidate: 60 },
  'cms-degraded': { revalidate: 30 },
}

export interface NextConfigOptions {
  paths?: PathsInput
  homeSlug?: string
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
  const homeSlug = options.homeSlug ?? DEFAULT_HOME_SLUG
  return {
    ...config,
    cacheComponents: true,
    cacheLife: { ...CACHE_LIFE, ...config.cacheLife },
    redirects: async () => [
      { source: `/${homeSlug}`, destination: '/', permanent: true },
      ...((await config.redirects?.()) ?? []),
    ],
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
