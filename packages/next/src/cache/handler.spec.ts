import type {
  CacheHandler,
  CacheHandlerValue,
} from 'next/dist/server/lib/incremental-cache'

import { SharedTags } from '@rblocks/core/cache'
import { cdnPurger } from '@rblocks/core/cdn'
import { areTagsExpired } from 'next/dist/server/lib/incremental-cache/tags-manifest.external.js'
import { nodeFs } from 'next/dist/server/lib/node-fs-methods'
import { tmpdir } from 'node:os'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CDN_MARKER } from '#cdn/markers.js'
import { fileSystemCache } from '#cdn/next-internals.js'

import { withRblocksCache } from './handler.js'
import { SITE_TAG } from './site-tag.js'

vi.mock('@rblocks/core/logger', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@rblocks/core/logger')>()),
  logger: { warn: vi.fn(), error: vi.fn() },
}))

type Value = Parameters<CacheHandler['set']>[1]
type GetContext = Parameters<CacheHandler['get']>[1]
type SetContext = Parameters<CacheHandler['set']>[2]

const zone = {
  zoneId: 'zone',
  apiToken: 'token',
  site: 'example.com',
  siteTag: SITE_TAG,
}
const FileSystemCache = fileSystemCache()
const getContext = {
  kind: 'APP_PAGE',
  isFallback: false,
} as unknown as GetContext
const setContext = {
  cacheControl: { revalidate: 2_592_000, expire: 31_536_000 },
} as SetContext
const context = {
  fs: nodeFs,
  serverDistDir: tmpdir(),
  flushToDisk: false,
  maxMemoryCacheSize: 50 * 1024 * 1024,
  revalidatedTags: [],
  _requestHeaders: {},
}

let keys = 0

async function stored(tags: string) {
  keys += 1
  const key = `/route-cache/APP_PAGE/spec/$/page-${keys}`
  const value = {
    kind: 'APP_PAGE',
    html: '<p>page</p>',
    headers: { 'x-next-cache-tags': tags, 'x-other': 'kept' },
    status: 200,
  }
  const handler = new (withRblocksCache(FileSystemCache, { zone }))(context)
  await handler.set(key, value as unknown as Value, setContext)
  return { handler, key, sent: value.headers }
}

const headersOf = (entry: CacheHandlerValue | null) =>
  entry?.value && 'headers' in entry.value ? entry.value.headers : undefined

describe('withRblocksCache', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('tags a freshly rendered response and its cached copy with every Next.js tag of the site, percent-encoded, but stores the entry without them', async () => {
    const { handler, key, sent } = await stored(
      '_N_T_/layout,symbol-slug:layout/header,page:/a b',
    )
    const expected = {
      'cache-tag':
        'example.com/_N_T_%2Flayout,example.com/symbol-slug%3Alayout%2Fheader,example.com/page%3A%2Fa%20b',
      [CDN_MARKER]: 'tagged',
      'x-other': 'kept',
    }
    expect(sent).toMatchObject(expected)
    expect(headersOf(await handler.get(key, getContext))).toMatchObject(
      expected,
    )
    const storedCopy = await new FileSystemCache(context).get(key, getContext)
    expect(headersOf(storedCopy)).toEqual({
      'x-next-cache-tags': '_N_T_/layout,symbol-slug:layout/header,page:/a b',
      'x-other': 'kept',
    })
  })

  it('purges a tag only after the wrapped handler expired it', async () => {
    const before = performance.timeOrigin + performance.now() - 1
    const expiredWhenPurged: boolean[] = []
    vi.spyOn(cdnPurger(zone), 'purge').mockImplementation((tags) => {
      expiredWhenPurged.push(areTagsExpired([...tags], before))
    })
    const { handler, key } = await stored('page:/hard')
    const now = performance.now()
    vi.spyOn(performance, 'now').mockReturnValue(now + 5)
    await handler.revalidateTag(['page:/hard'], { expire: 0 })
    await vi.waitFor(() => {
      expect(expiredWhenPurged).toEqual([true])
    })
    expect(await handler.get(key, getContext)).toBeNull()
  })

  it('shares a revalidation with the other instances before purging it, and applies theirs to its own caches only', async () => {
    const tags = new SharedTags(new Promise(() => {}), 'example.com', SITE_TAG)
    const order: string[] = []
    vi.spyOn(tags, 'publish').mockImplementation(async (revalidated) => {
      order.push(`publish ${revalidated.join()}`)
    })
    const follow = vi.spyOn(tags, 'follow').mockImplementation(() => {})
    const purge = vi
      .spyOn(cdnPurger(zone), 'purge')
      .mockImplementation((purged) => {
        order.push(`purge ${purged.join()}`)
      })
    const handler = new (withRblocksCache(FileSystemCache, { zone, tags }))(
      context,
    )
    await handler.revalidateTag('page:/shared', { expire: 0 })
    await vi.waitFor(() => {
      expect(order).toEqual(['publish page:/shared', 'purge page:/shared'])
    })

    const before = performance.timeOrigin + performance.now() - 1
    const useCache = { updateTags: vi.fn(async () => {}) }
    const handlers = Symbol.for('@next/cache-handlers-set')
    Object.assign(globalThis, { [handlers]: new Set([useCache]) })
    const [expire] = follow.mock.calls[0]!
    await expire(['page:/remote'], { expire: 0 })
    Reflect.deleteProperty(globalThis, handlers)
    expect(areTagsExpired(['page:/remote'], before)).toBe(true)
    expect(useCache.updateTags).toHaveBeenCalledWith(['page:/remote'], {
      expire: 0,
    })
    expect(purge).toHaveBeenCalledOnce()
  })

  it('leaves the marker off a response whose tags Cloudflare would not all keep', async () => {
    const tags = Array.from({ length: 1001 }, (_, index) => `tag-${index}`)
    const { handler, key, sent } = await stored(tags.join(','))
    expect(sent).not.toHaveProperty(CDN_MARKER)
    expect(headersOf(await handler.get(key, getContext))).not.toHaveProperty(
      'cache-tag',
    )
  })

  it('wraps a handler without resetRequestCache, which Next.js calls only when present', () => {
    class Minimal {
      get = async () => null
      set = async () => {}
      revalidateTag = async () => {}
    }
    const handler = new (withRblocksCache(Minimal, { zone }))(context)
    expect(() => handler.resetRequestCache?.()).not.toThrow()
  })

  it('returns the handler itself without a CDN or Redis', () => {
    expect(withRblocksCache(FileSystemCache)).toBe(FileSystemCache)
  })

  it('connects to no Redis while Next.js builds the site', () => {
    vi.stubEnv('BLOCKS_REDIS_URL', 'redis://127.0.0.1:1')
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    expect(withRblocksCache(FileSystemCache)).toBe(FileSystemCache)
  })
})
