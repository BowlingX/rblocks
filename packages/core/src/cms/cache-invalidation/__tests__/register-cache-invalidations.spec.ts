import { describe, expect, test, vi } from 'vitest'

import type { HandleContext } from '../register-cache-invalidations.js'

import {
  pageCacheTag,
  symbolCacheTag,
  variantCacheTag,
} from '../../static/cache.js'
import {
  createAssetChangeQueue,
  handleAssetsChanged,
  handlePublishApplied,
  handleVariantChanged,
  makePostInvalidator,
} from '../register-cache-invalidations.js'

const SLUG = 'products/about'
const VARIANT = '00000000-0000-7000-8000-00000000aaaa'
const SYMBOL = '00000000-0000-7000-8000-0000000000bb'

function ctx(overrides: Partial<HandleContext>) {
  return {
    graphqlUrl: 'http://x/api/graphql',
    tokenClient: { getAccessToken: vi.fn(async () => 'token') },
    invalidateTags: vi.fn(async () => {}),
    ...overrides,
  }
}

describe('handlePublishApplied', () => {
  test('posts variant + slug tags for an unpublish-shaped hydration', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => ({
      publishId: 'pub-1',
      affectedSlugs: [SLUG],
      affectedVariantIds: [VARIANT],
      affectedSymbolIds: [],
    }))
    await handlePublishApplied('pub-1', ctx({ invalidateTags, hydrate }))

    expect(hydrate).toHaveBeenCalledWith('pub-1', {
      endpoint: 'http://x/api/graphql',
      accessToken: 'token',
    })
    expect(invalidateTags).toHaveBeenCalledTimes(1)
    expect(invalidateTags).toHaveBeenCalledWith([
      pageCacheTag(SLUG),
      variantCacheTag(VARIANT),
    ])
  })

  test('includes symbol tags', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => ({
      publishId: 'pub-2',
      affectedSlugs: [],
      affectedVariantIds: [],
      affectedSymbolIds: [SYMBOL],
    }))
    await handlePublishApplied('pub-2', ctx({ invalidateTags, hydrate }))
    expect(invalidateTags).toHaveBeenCalledWith([symbolCacheTag(SYMBOL)])
  })

  test('does not invalidate when hydration returns null', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => null)
    await handlePublishApplied('pub-3', ctx({ invalidateTags, hydrate }))
    expect(invalidateTags).not.toHaveBeenCalled()
  })

  test('swallows hydration errors without throwing', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => {
      throw new Error('boom')
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(
      handlePublishApplied('pub-4', ctx({ invalidateTags, hydrate })),
    ).resolves.toBeUndefined()
    expect(invalidateTags).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('handleVariantChanged', () => {
  test('posts variant + page tags for a page-variant settings event', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      {
        event: 'update',
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: [SLUG],
          affectedSymbolId: null,
        },
      },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      pageCacheTag(SLUG),
    ])
  })

  test('posts variant + symbol tags for a symbol-variant settings event', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      {
        event: 'update',
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: null,
          affectedSymbolId: SYMBOL,
        },
      },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      symbolCacheTag(SYMBOL),
    ])
  })

  test('falls back to the payload id when the row is hidden or deleted', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      { event: 'delete', id: VARIANT, variant: null },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([variantCacheTag(VARIANT)])
  })

  test('filters null slug entries', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      {
        event: 'update',
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: [null, SLUG],
          affectedSymbolId: null,
        },
      },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      pageCacheTag(SLUG),
    ])
  })
})

describe('asset changes', () => {
  test('changed assets invalidate the pages and symbols publishing them in one lookup', async () => {
    const invalidateTags = vi.fn(async () => {})
    const variants = vi.fn(async () => [
      { rowId: VARIANT, affectedSlugPaths: [SLUG], affectedSymbolId: null },
      { rowId: VARIANT, affectedSlugPaths: [SLUG], affectedSymbolId: SYMBOL },
    ])
    await handleAssetsChanged(
      ['asset-1', 'asset-2'],
      ctx({ invalidateTags, variants }),
    )

    expect(variants).toHaveBeenCalledExactlyOnceWith(['asset-1', 'asset-2'], {
      endpoint: 'http://x/api/graphql',
      accessToken: 'token',
    })
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      pageCacheTag(SLUG),
      symbolCacheTag(SYMBOL),
    ])
  })

  test('the queue drops creates and flushes each changed id once per window', async () => {
    vi.useFakeTimers()
    const flush = vi.fn(async (_assetIds: string[]) => {})
    const queue = createAssetChangeQueue(flush)

    queue.add({ event: 'create', id: 'new' })
    queue.add({ event: 'update', id: 'a' })
    queue.add({ event: 'update', id: 'a' })
    queue.add({ event: 'delete', id: 'b' })
    await vi.advanceTimersByTimeAsync(250)

    expect(flush).toHaveBeenCalledExactlyOnceWith(['a', 'b'])
    vi.useRealTimers()
  })

  test('the queue retries a failed flush', async () => {
    vi.useFakeTimers()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const flush = vi
      .fn(async (_assetIds: string[]) => {})
      .mockRejectedValueOnce(new Error('backend down'))
    const queue = createAssetChangeQueue(flush)

    queue.add({ event: 'update', id: 'a' })
    await vi.advanceTimersByTimeAsync(250)
    await vi.advanceTimersByTimeAsync(5000)

    expect(flush.mock.calls).toEqual([[['a']], [['a']]])
    error.mockRestore()
    vi.useRealTimers()
  })
})

describe('makePostInvalidator', () => {
  test('skips the POST when there are no tags', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 200 }))
    const invalidate = makePostInvalidator('http://x/api/revalidate', 'secret')
    await invalidate([])
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  test('POSTs the tags with a bearer secret', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 200 }))
    const invalidate = makePostInvalidator('http://x/api/revalidate', 'secret')
    await invalidate([pageCacheTag(SLUG)])

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]!
    const headers = init!.headers as Record<string, string>
    expect(url).toBe('http://x/api/revalidate')
    expect(init!.method).toBe('POST')
    expect(headers['authorization']).toBe('Bearer secret')
    expect(JSON.parse(init!.body as string)).toEqual({
      tags: [pageCacheTag(SLUG)],
    })
    fetchSpy.mockRestore()
  })
})
