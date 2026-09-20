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

/**
 * Asks the network only for assets the session does not hold yet, so editing a
 * placed image (crop, flip, resize) re-resolves without a request. An explicit
 * refresh asks for all of them.
 */
export function createAssetPreviewsFetch(
  client: ApolloClient,
): FetchAssetPreviews {
  const readCached = createCachedAssetEnrichment(client)

  return async (ids, signal, refresh) => {
    const rows = new Map<string, AssetPreviewEnrichment>()
    for (const id of refresh ? [] : ids) {
      const cached = readCached(id)
      if (cached) rows.set(id, cached)
    }
    const missing = ids.filter((id) => !rows.has(id))
    if (missing.length === 0) return rows

    const { data } = await client.query({
      query: AssetFieldPreviewsDoc,
      variables: { ids: missing },
      fetchPolicy: 'network-only',
      context: { fetchOptions: { signal } },
    })
    for (const row of data?.assetPreviews ?? []) {
      const asset = unmask(AssetFieldEnrichmentDoc, row)
      rows.set(asset.rowId, toEnrichment(asset))
    }
    return rows
  }
}
