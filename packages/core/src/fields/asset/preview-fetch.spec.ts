import type { ApolloClient } from '@apollo/client'

import { describe, expect, it, vi } from 'vitest'

import { createAssetPreviewsFetch } from './preview-fetch.js'

describe('createAssetPreviewsFetch', () => {
  it('queries previews network-only and maps rows into enrichment by id', async () => {
    const query = vi.fn(async () => ({
      data: {
        assetPreviews: [
          {
            id: 'a',
            kind: 'image',
            mimeType: 'image/png',
            width: 10,
            height: 5,
            thumbhash: 'h',
            altText: 'alt',
            customMetadata: { copyright: 'ACME' },
          },
          { id: 'b', kind: 'video' },
        ],
      },
    }))
    const fetchPreviews = createAssetPreviewsFetch({
      query,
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
      mimeType: null,
      width: null,
      height: null,
      thumbhash: null,
      altText: null,
      customMetadata: null,
    })
  })
})
