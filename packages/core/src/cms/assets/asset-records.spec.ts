import type { ApolloClient } from '@apollo/client'

import { print } from 'graphql'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createCmsCache } from '#cms/apollo'
import { AssetGalleryAssetFragment } from '#cms/assets/gallery/operations.js'
import { AssetFieldPreviewsQuery } from '#fields/asset/operations.js'

import { createAssetRecords } from './asset-records.js'

interface Change {
  event: string
  id: string
}

function previewRow(rowId: string, altText: string) {
  return {
    __typename: 'ImageAsset',
    rowId,
    contentType: 'image/png',
    width: 10,
    height: 5,
    thumbhash: 'h',
    altText,
    customMetadata: { copyright: 'ACME' },
    watermark: false,
    watermarkPosition: null as string | null,
    updatedAt: altText,
  }
}

function setup(cache = createCmsCache()) {
  let altText = 'first'
  let emit: (change: Change) => void = () => {}
  let end = () => {}
  const reconnectListeners = new Set<() => void>()
  const subscribed = vi.fn()
  const query = vi.fn(
    async ({ variables }: { variables: { ids: string[] } }) => ({
      data: {
        assetPreviews: variables.ids
          .filter((id) => id !== 'missing')
          .map((id) => previewRow(id, altText)),
      },
    }),
  )
  const unsubscribe = vi.fn()
  const client = {
    query,
    cache,
    subscribe: () => ({
      subscribe(observer: {
        next: (result: { data: { assetChanged: Change } }) => void
        complete: () => void
      }) {
        subscribed()
        emit = (assetChanged) => observer.next({ data: { assetChanged } })
        end = observer.complete
        return { unsubscribe }
      },
    }),
  } as unknown as ApolloClient
  return {
    records: createAssetRecords(client, (listener) => {
      reconnectListeners.add(listener)
      return () => reconnectListeners.delete(listener)
    }),
    reconnect: () => {
      for (const listener of reconnectListeners) listener()
    },
    query,
    unsubscribe,
    subscribed,
    emit: (change: Change) => emit(change),
    end: () => end(),
    rename: (next: string) => {
      altText = next
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('createAssetRecords', () => {
  it('keeps one record instance per asset until it changes', async () => {
    const { records } = setup()
    expect(records.read('a')).toBeUndefined()

    await records.load(['a', 'missing'])
    const first = records.read('a')
    expect(first).toMatchObject({ altText: 'first', width: 10 })
    expect(records.read('missing')).toBeNull()

    await records.load(['a'], true)
    expect(records.read('a')).toBe(first)
  })

  it('holds the raw watermark columns and requests no watermark config', async () => {
    const { records, query } = setup()
    query.mockResolvedValueOnce({
      data: {
        assetPreviews: [
          { ...previewRow('a', 'x'), watermark: true, watermarkPosition: 'w' },
        ],
      },
    })

    await records.load(['a'])

    expect(records.read('a')).toMatchObject({
      watermark: true,
      watermarkPosition: 'w',
    })
    expect(query).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ query: AssetFieldPreviewsQuery }),
    )
    expect(print(AssetFieldPreviewsQuery)).not.toContain('assetWatermarkConfig')
  })

  it('issues one query for two concurrent loads', async () => {
    const { records, query } = setup()

    await Promise.all([records.load(['a', 'b']), records.load(['b', 'a'])])

    expect(query).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        variables: { ids: ['a', 'b'] },
        fetchPolicy: 'network-only',
      }),
    )
  })

  it('settles a failed load as no record and asks again next time', async () => {
    const { records, query } = setup()
    query.mockRejectedValueOnce(new Error('offline'))

    await expect(records.load(['a'])).resolves.toBeUndefined()
    expect(records.read('a')).toBeNull()

    await records.load(['a'])
    expect(records.read('a')?.altText).toBe('first')
  })

  it('reports an asset as gone only once the server answered without it', async () => {
    const { records, query } = setup()
    const onChange = vi.fn()
    records.subscribe('missing', onChange)
    query.mockRejectedValueOnce(new Error('offline'))

    await records.load(['missing'])
    expect(records.read('missing')).toBeNull()
    expect(records.gone('missing')).toBe(false)

    onChange.mockClear()
    await records.load(['missing'])
    expect(records.gone('missing')).toBe(true)
    expect(onChange).toHaveBeenCalled()
    expect(records.gone('a')).toBe(false)
  })

  // Stored under the id the cache derives, so a key-policy change fails here.
  it('reads the entity the gallery wrote before any query', () => {
    const cache = createCmsCache()
    const data = {
      __typename: 'ImageAsset' as const,
      rowId: 'a',
      state: 'ready' as const,
      classificationStatus: 'completed' as const,
      revision: 1,
      category: 'image' as const,
      contentType: 'image/png',
      originalFilename: 'cat.png',
      sizeBytes: '1',
      altText: 'A cat',
      tags: [],
      customMetadata: {},
      caption: null,
      watermark: false,
      watermarkPosition: null,
      exif: null,
      createdAt: 'now',
      updatedAt: 'now',
      thumbnailUrl: null,
      previewUrl: null,
      downloadUrl: null,
      width: 800,
      height: 600,
      thumbhash: 'h',
    }
    cache.writeFragment({
      id: cache.identify(data),
      fragment: AssetGalleryAssetFragment,
      fragmentName: 'AssetGalleryAsset',
      data,
    })
    const { records, query } = setup(cache)

    const record = records.read('a')
    expect(record).toMatchObject({ altText: 'A cat', width: 800 })
    expect(records.read('a')).toBe(record)
    expect(query).not.toHaveBeenCalled()
  })

  it('refetches a changed asset in use and reports it to the watcher', async () => {
    vi.useFakeTimers()
    const { records, query, emit, rename, unsubscribe } = setup()
    const onChange = vi.fn()
    const stop = records.watch((id) => id === 'a', onChange)
    await records.load(['a'])

    rename('second')
    emit({ event: 'create', id: 'a' })
    emit({ event: 'update', id: 'elsewhere' })
    emit({ event: 'update', id: 'a' })
    emit({ event: 'update', id: 'a' })
    await vi.advanceTimersByTimeAsync(200)

    expect(query).toHaveBeenCalledTimes(2)
    expect(records.read('a')?.altText).toBe('second')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('a')

    stop()
    await vi.advanceTimersByTimeAsync(0)
    expect(unsubscribe).toHaveBeenCalledOnce()
  })

  it('asks the network again once the feed stopped', async () => {
    const { records, rename } = setup()
    const stop = records.watch(() => true, vi.fn())
    await records.load(['a'])
    stop()
    await Promise.resolve()

    rename('second')
    records.watch(() => true, vi.fn())
    await records.load(['a'])

    expect(records.read('a')?.altText).toBe('second')
  })

  it('reopens an ended feed and catches up on the held records', async () => {
    vi.useFakeTimers()
    const { records, subscribed, end, rename } = setup()
    records.watch(() => true, vi.fn())
    await records.load(['a'])

    rename('second')
    end()
    await vi.advanceTimersByTimeAsync(6000)

    expect(subscribed).toHaveBeenCalledTimes(2)
    expect(records.read('a')?.altText).toBe('second')
  })

  it('reloads every held record after the socket reconnects', async () => {
    vi.useFakeTimers()
    const { records, rename, reconnect } = setup()
    records.watch(() => true, vi.fn())
    await records.load(['a'])

    rename('second')
    reconnect()
    await vi.advanceTimersByTimeAsync(1000)

    expect(records.read('a')?.altText).toBe('second')
  })
})
