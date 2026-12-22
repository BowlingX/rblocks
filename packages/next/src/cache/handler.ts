import type {
  CacheHandler,
  CacheHandlerContext,
} from 'next/dist/server/lib/incremental-cache'
import type { OutgoingHttpHeaders } from 'node:http'

import {
  type SharedTags,
  sharedRedis,
  sharedTags,
  TRACED_TAGS,
} from '@rblocks/core/cache'
import {
  cacheTagHeader,
  type CloudflareZone,
  cdnPurger,
  cloudflareZone,
} from '@rblocks/core/cdn'
import { withSpan } from '@rblocks/core/observability'

import { CDN_MARKER, CDN_MARKER_VALUE } from '#cdn/markers.js'
import { fileSystemCache, useCacheHandlers } from '#cdn/next-internals.js'
import { isProductionBuild } from '#production-build.js'

import { refreshSavedPages } from './refresh-saved-pages.js'
import { SITE_TAG } from './site-tag.js'

type WrappedHandler = Omit<CacheHandler, 'resetRequestCache'> &
  Partial<Pick<CacheHandler, 'resetRequestCache'>>
type CacheHandlerClass<Context extends CacheHandlerContext> = new (
  ctx: Context,
) => WrappedHandler

const NEXT_CACHE_TAGS = 'x-next-cache-tags'

function hasHeaders<T extends object>(
  value: T | null | undefined,
): value is T & { headers: OutgoingHttpHeaders } {
  return Boolean(value && 'headers' in value && value.headers)
}

function tagged(site: string, headers: OutgoingHttpHeaders) {
  const tags = headers[NEXT_CACHE_TAGS]
  const value =
    typeof tags === 'string' ? cacheTagHeader(site, tags) : undefined
  return value
    ? { ...headers, 'cache-tag': value, [CDN_MARKER]: CDN_MARKER_VALUE }
    : headers
}

const runtimeRedis = () => (isProductionBuild() ? undefined : sharedRedis())

/** Applies the tags that other instances revalidate to the caches of this one. */
function followTags(tags: SharedTags, handler: WrappedHandler) {
  void tags.follow(async (revalidated, durations) => {
    await Promise.all([
      handler.revalidateTag(revalidated, durations),
      ...useCacheHandlers().map((cache) =>
        cache.updateTags(revalidated, durations),
      ),
    ])
  })
}

interface CacheOptions {
  /** The Cloudflare zone in front of the site, from `BLOCKS_CDN`. */
  zone?: CloudflareZone
  /** The revalidated tags the site's instances share, from `BLOCKS_REDIS_URL`. */
  tags?: SharedTags
}

/** Shares revalidated tags among the site's instances through Redis, and behind Cloudflare tags cached responses with `Cache-Tag` and purges revalidated tags. Returns `Handler` without either. Connects to Redis only once the site runs, not while Next.js builds it. */
export function withRblocksCache<Context extends CacheHandlerContext>(
  Handler: CacheHandlerClass<Context>,
  {
    zone = cloudflareZone(SITE_TAG),
    tags = sharedTags(runtimeRedis(), SITE_TAG),
  }: CacheOptions = {},
): CacheHandlerClass<Context> {
  if (!zone && !tags) return Handler
  const purger = zone && cdnPurger(zone, runtimeRedis())
  return class RblocksCacheHandler implements CacheHandler {
    readonly #handler: WrappedHandler

    constructor(ctx: Context) {
      const handler = new Handler(ctx)
      this.#handler = handler
      if (tags) followTags(tags, handler)
    }

    async get(...args: Parameters<CacheHandler['get']>) {
      const entry = await this.#handler.get(...args)
      const value = entry?.value
      if (!zone || !entry || !hasHeaders(value)) return entry
      const headers = tagged(zone.site, value.headers)
      return { ...entry, value: { ...value, headers } }
    }

    set(...[key, data, ctx]: Parameters<CacheHandler['set']>) {
      if (!zone || !hasHeaders(data)) return this.#handler.set(key, data, ctx)
      const stored = { ...data }
      data.headers = tagged(zone.site, data.headers)
      return this.#handler.set(key, stored, ctx)
    }

    revalidateTag(
      ...[revalidated, durations]: Parameters<CacheHandler['revalidateTag']>
    ) {
      const list = [revalidated].flat()
      const attributes = {
        'rblocks.cache.tags': list.slice(0, TRACED_TAGS),
        'rblocks.cache.expire': durations?.expire,
      }
      return withSpan('rblocks.cache.revalidate', attributes, async () => {
        await this.#handler.revalidateTag(revalidated, durations)
        void this.#share(list, durations)
      })
    }

    async #share(revalidated: string[], durations?: { expire?: number }) {
      await tags?.publish(revalidated, durations)
      purger?.purge(revalidated)
    }

    resetRequestCache() {
      this.#handler.resetRequestCache?.()
    }
  }
}

export default withRblocksCache(refreshSavedPages(fileSystemCache()))
