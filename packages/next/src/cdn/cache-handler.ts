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

/** Tags cached responses with Cloudflare's `Cache-Tag` and purges revalidated tags. Returns `Handler` when `BLOCKS_CDN` is off. */
export function withCdnTags<Context extends CacheHandlerContext>(
  Handler: CacheHandlerClass<Context>,
  zone: CloudflareZone | undefined = cloudflareZone(),
): CacheHandlerClass<Context> {
  if (!zone) return Handler
  const purger = cdnPurger(zone)
  return class CdnTaggedCacheHandler implements CacheHandler {
    readonly #handler: WrappedHandler

    constructor(ctx: Context) {
      this.#handler = new Handler(ctx)
    }

    async get(...args: Parameters<CacheHandler['get']>) {
      const entry = await this.#handler.get(...args)
      const value = entry?.value
      if (!entry || !hasHeaders(value)) return entry
      const headers = tagged(zone.site, value.headers)
      return { ...entry, value: { ...value, headers } }
    }

    set(...[key, data, ctx]: Parameters<CacheHandler['set']>) {
      if (!hasHeaders(data)) return this.#handler.set(key, data, ctx)
      const stored = { ...data }
      data.headers = tagged(zone.site, data.headers)
      return this.#handler.set(key, stored, ctx)
    }

    async revalidateTag(...args: Parameters<CacheHandler['revalidateTag']>) {
      await this.#handler.revalidateTag(...args)
      purger.purge([args[0]].flat())
    }

    resetRequestCache() {
      this.#handler.resetRequestCache?.()
    }
  }
}

export default withCdnTags(fileSystemCache())
