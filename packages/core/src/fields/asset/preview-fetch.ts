import type { ApolloClient } from '@apollo/client'

import type { AssetFieldEnrichmentFragment } from '#gql/graphql.js'

import { assetCacheId } from '#cms/apollo'
import { assetSize, assetThumbhash } from '#cms/assets/gallery/asset-media.js'
import { useFragment as unmask } from '#gql/fragment-masking.js'

import type {
  AssetPreviewEnrichment,
  FetchAssetPreviews,
  ReadAssetEnrichment,
} from './resolver.js'

import {
  AssetFieldEnrichmentFragment as AssetFieldEnrichmentDoc,
  AssetFieldPreviewsQuery as AssetFieldPreviewsDoc,
} from './operations.js'

function toEnrichment(
  asset: AssetFieldEnrichmentFragment,
): AssetPreviewEnrichment {
  const size = assetSize(asset)
  return {
    width: size?.width ?? null,
    height: size?.height ?? null,
    mimeType: asset.contentType,
    thumbhash: assetThumbhash(asset),
    altText: asset.altText ?? null,
    customMetadata: asset.customMetadata as Record<string, unknown> | null,
  }
}

/**
 * Fills a preview row from what the session already knows. Both the gallery and
 * the metadata mutation write this entity, so it is current.
 */
export function createCachedAssetEnrichment(
  client: ApolloClient,
): ReadAssetEnrichment {
  return (id) => {
    const asset = client.cache.readFragment({
      id: assetCacheId(id),
      fragment: AssetFieldEnrichmentDoc,
      fragmentName: 'AssetFieldEnrichment',
    })
    return asset ? toEnrichment(asset) : undefined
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
      (data?.assetPreviews ?? []).map((row) => {
        const asset = unmask(AssetFieldEnrichmentDoc, row)
        return [asset.rowId, toEnrichment(asset)]
      }),
    )
  }
}
