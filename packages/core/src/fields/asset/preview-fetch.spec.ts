import type { ApolloClient } from '@apollo/client'

import { describe, expect, it, vi } from 'vitest'

import { assetCacheId, createCmsCache } from '#cms/apollo'
import { AssetGalleryAssetFragment } from '#cms/assets/gallery/operations.js'

import {
  createAssetPreviewsFetch,
  createCachedAssetEnrichment,
} from './preview-fetch.js'

describe('createAssetPreviewsFetch', () => {
  it('queries previews network-only and maps rows into enrichment by id', async () => {
    const query = vi.fn(async () => ({
      data: {
        assetPreviews: [
          {
            __typename: 'ImageAsset',
            rowId: 'a',
            contentType: 'image/png',
            width: 10,
            height: 5,
            thumbhash: 'h',
            altText: 'alt',
            customMetadata: { copyright: 'ACME' },
          },
          {
            __typename: 'FileAsset',
            rowId: 'b',
            contentType: 'application/pdf',
            altText: null,
            customMetadata: null,
          },
        ],
      },
    }))
    const fetchPreviews = createAssetPreviewsFetch({
      query,
      cache: createCmsCache(),
    } as unknown as ApolloClient)

    const rows = await fetchPreviews(['a', 'b'])

    expect(query).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { ids: ['a', 'b'] },
        fetchPolicy: 'network-only',
      }),
    )
    expect(rows.get('a')).toEqual({
      mimeType: 'image/png',
      width: 10,
      height: 5,
      thumbhash: 'h',
      altText: 'alt',
      customMetadata: { copyright: 'ACME' },
    })
    expect(rows.get('b')).toEqual({
      mimeType: 'application/pdf',
      width: null,
      height: null,
      thumbhash: null,
      altText: null,
      customMetadata: null,
    })
  })
})

describe('createCachedAssetEnrichment', () => {
  // Stored under the id the cache derives, so a key-policy change fails here.
  function cacheWithAsset() {
    const cache = createCmsCache()
    const data = {
      __typename: 'ImageAsset' as const,
      rowId: 'a',
      state: 'ready' as const,
      classificationStatus: 'completed' as const,
      category: 'image' as const,
      contentType: 'image/png',
      originalFilename: 'cat.png',
      sizeBytes: '1',
      altText: 'A cat',
      tags: [],
      customMetadata: { copyright: '© me' },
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
    return cache
  }

  // A marker carries an id and a kind, never a GraphQL typename.
  it('identifies every asset subtype by row id alone', () => {
    const cache = createCmsCache()
    for (const __typename of ['ImageAsset', 'VideoAsset', 'FileAsset']) {
      expect(cache.identify({ __typename, rowId: 'a' })).toBe(assetCacheId('a'))
    }
  })

  const read = createCachedAssetEnrichment({
    cache: cacheWithAsset(),
  } as unknown as ApolloClient)

  it('reads the concrete asset entity the gallery wrote', () => {
    expect(read('a')).toEqual({
      mimeType: 'image/png',
      width: 800,
      height: 600,
      thumbhash: 'h',
      altText: 'A cat',
      customMetadata: { copyright: '© me' },
    })
  })

  it('reports nothing for an asset the session has not seen', () => {
    expect(read('unseen')).toBeUndefined()
  })

  it('fetches only the assets the session does not hold', async () => {
    const query = vi.fn(async () => ({ data: { assetPreviews: [] } }))
    const fetchPreviews = createAssetPreviewsFetch({
      query,
      cache: cacheWithAsset(),
    } as unknown as ApolloClient)

    expect((await fetchPreviews(['a'])).get('a')?.altText).toBe('A cat')
    expect(query).not.toHaveBeenCalled()

    await fetchPreviews(['a', 'unseen'])
    expect(query).toHaveBeenCalledWith(
      expect.objectContaining({ variables: { ids: ['unseen'] } }),
    )

    await fetchPreviews(['a'], undefined, true)
    expect(query).toHaveBeenLastCalledWith(
      expect.objectContaining({ variables: { ids: ['a'] } }),
    )
  })
})
