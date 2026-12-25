import type { NextConfig } from 'next'

import { fileURLToPath } from 'node:url'

import type { Paths, PathsInput } from '../paths.js'

import { CACHE_LIFE } from '../cache-life.js'
import { hasCacheInternals } from '../cdn/next-internals.js'
import { WELL_KNOWN_REWRITES, resolvePaths } from '../paths.js'

export interface NextConfigOptions {
  paths?: PathsInput
}

type RewriteResult = Awaited<ReturnType<NonNullable<NextConfig['rewrites']>>>
type Rewrite = Extract<RewriteResult, unknown[]>[number]
type HeaderRule = Awaited<
  ReturnType<NonNullable<NextConfig['headers']>>
>[number]

const NOT_FRAMED = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
]

/** Rules match the path as it was sent, so one that escapes plain characters, as no browser does by itself, could reach the editor past its rule. */
const NEEDLESSLY_ESCAPED =
  '/:path(.*%(?:2[deDE]|3[0-9]|[46][1-9a-fA-F]|[57][0-9aA]|5[fF]|7[eE]).*)'

function securityHeaders(paths: Paths): HeaderRule[] {
  return [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
    { source: `${paths.editor}/:path*`, headers: NOT_FRAMED },
    { source: NEEDLESSLY_ESCAPED, headers: NOT_FRAMED },
  ]
}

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

const OPTIONAL_CLOUDFLARE_SDK = {
  path: /[/\\]cdn[/\\]cloudflare\.[jt]s$/u,
  title: /Can't resolve 'cloudflare'/u,
}

/** Next compiles a config it loads from source to CommonJS, where `import.meta.resolve` gives a path. */
function cacheHandlerPath() {
  const resolved = import.meta.resolve('#cache/handler.js')
  return resolved.startsWith('file:') ? fileURLToPath(resolved) : resolved
}

function rblocksCacheHandler() {
  if (!hasCacheInternals()) {
    console.warn(
      'rblocks: this Next.js version moved the cache handler rblocks wraps; pages carry no CDN cache tags, so a CDN in front stores none of them, and instances sharing Redis keep their revalidations to themselves',
    )
    return
  }
  return cacheHandlerPath()
}

export function createNextConfig(
  config: NextConfig = {},
  options: NextConfigOptions = {},
): NextConfig {
  const paths = resolvePaths(options.paths)
  return {
    partialPrefetching: true,
    poweredByHeader: false,
    ...config,
    cacheComponents: true,
    cacheHandler: config.cacheHandler ?? rblocksCacheHandler(),
    serverExternalPackages: [
      ...(config.serverExternalPackages ?? []),
      'ioredis',
      'cloudflare',
    ],
    turbopack: {
      ...config.turbopack,
      ignoreIssue: [
        ...(config.turbopack?.ignoreIssue ?? []),
        OPTIONAL_CLOUDFLARE_SDK,
      ],
    },
    cacheLife: { ...CACHE_LIFE, ...config.cacheLife },
    headers: async () => [
      ...securityHeaders(paths),
      ...((await config.headers?.()) ?? []),
    ],
    rewrites: async () => {
      const user = await userRewrites(config)
      return {
        ...user,
        beforeFiles: [...wellKnownRewrites(paths), ...user.beforeFiles],
      }
    },
  }
}
