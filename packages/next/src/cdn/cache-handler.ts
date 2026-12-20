import type {
  CacheHandler,
  CacheHandlerContext,
} from 'next/dist/server/lib/incremental-cache'
import type { OutgoingHttpHeaders } from 'node:http'

import { type CloudflareZone, cloudflareZone } from './env.js'
import { CDN_MARKER, CDN_MARKER_VALUE } from './markers.js'
import { fileSystemCache } from './next-internals.js'
import { cdnPurger } from './purge.js'
import { cacheTagHeader } from './tags.js'

type CacheHandlerClass<Context extends CacheHandlerContext> = new (
  ctx: Context,
) => CacheHandler

const NEXT_CACHE_TAGS = 'x-next-cache-tags'

function hasHeaders<T extends object>(
  value: T | null | undefined,
): value is T & { headers: OutgoingHttpHeaders } {
  return Boolean(value && 'headers' in value && value.headers)
}

function tagged(headers: OutgoingHttpHeaders) {
  const tags = headers[NEXT_CACHE_TAGS]
  const value = typeof tags === 'string' ? cacheTagHeader(tags) : undefined
  return value
    ? { ...headers, 'cache-tag': value, [CDN_MARKER]: CDN_MARKER_VALUE }
    : headers
}

/** Wraps a Next.js cache handler class for a CDN in front of the site: responses from its entries carry their Next.js cache tags in Cloudflare's `Cache-Tag` header, and every tag Next.js revalidates is purged from the zone after `Handler` expired it. Returns `Handler` itself when `BLOCKS_CDN` is off. */
export function withCdnTags<Context extends CacheHandlerContext>(
  Handler: CacheHandlerClass<Context>,
  zone: CloudflareZone | undefined = cloudflareZone(),
): CacheHandlerClass<Context> {
  if (!zone) return Handler
  const purger = cdnPurger(zone)
  return class CdnTaggedCacheHandler implements CacheHandler {
    readonly #handler: CacheHandler

    constructor(ctx: Context) {
      this.#handler = new Handler(ctx)
    }

    async get(...args: Parameters<CacheHandler['get']>) {
      const entry = await this.#handler.get(...args)
      const value = entry?.value
      if (!entry || !hasHeaders(value)) return entry
      return { ...entry, value: { ...value, headers: tagged(value.headers) } }
    }

    set(...[key, data, ctx]: Parameters<CacheHandler['set']>) {
      if (!hasHeaders(data)) return this.#handler.set(key, data, ctx)
      const stored = { ...data }
      data.headers = tagged(data.headers)
      return this.#handler.set(key, stored, ctx)
    }

    async revalidateTag(...args: Parameters<CacheHandler['revalidateTag']>) {
      await this.#handler.revalidateTag(...args)
      purger.purge([args[0]].flat())
    }

    resetRequestCache() {
      this.#handler.resetRequestCache()
    }
  }
}

export default withCdnTags(fileSystemCache())
