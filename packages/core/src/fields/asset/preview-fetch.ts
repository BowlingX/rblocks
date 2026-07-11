import type { ApolloClient } from '@apollo/client'

import type { AssetFieldPreviewsQuery } from '#gql/graphql.js'

import type { AssetPreviewEnrichment, FetchAssetPreviews } from './resolver.js'

import { AssetFieldPreviewsQuery as AssetFieldPreviewsDoc } from './operations.js'

type PreviewRow = AssetFieldPreviewsQuery['assetPreviews'][number]

function toEnrichment(row: PreviewRow): AssetPreviewEnrichment {
  return {
    mimeType: row.mimeType ?? null,
    width: row.width ?? null,
    height: row.height ?? null,
    thumbhash: row.thumbhash ?? null,
    altText: row.altText ?? null,
    customMetadata: (row.customMetadata ?? null) as Record<
      string,
      unknown
    > | null,
  }
}

export function createAssetPreviewsFetch(
  client: ApolloClient,
): FetchAssetPreviews {
  return async (ids, signal) => {
    const { data } = await client.query({
      query: AssetFieldPreviewsDoc,
      variables: { ids },
      fetchPolicy: 'network-only',
      context: { fetchOptions: { signal } },
    })
    return new Map(
      (data?.assetPreviews ?? []).map((row) => [row.id, toEnrichment(row)]),
    )
  }
}
