import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { AssetGalleryAssetFragment } from '#cms/assets/gallery/operations.js'
import { useFragment as readFragment } from '#gql/fragment-masking.js'

import type { AssetFieldValue } from '../asset/types.js'

import { assetMarker } from '../asset/helpers.js'

export function markerFromGalleryItem(
  item: AssetGalleryItemFragment,
): AssetFieldValue | null {
  const asset = readFragment(AssetGalleryAssetFragment, item.asset)
  if (!asset) return null
  let width: number | null = null
  let height: number | null = null
  let thumbhash: string | null = null
  if (asset.__typename === 'ImageAsset') {
    width = asset.width ?? null
    height = asset.height ?? null
    thumbhash = asset.thumbhash ?? null
  } else if (asset.__typename === 'VideoAsset') {
    width = asset.width ?? null
    height = asset.height ?? null
  }
  return assetMarker(asset.rowId, asset.category, { width, height, thumbhash })
}

export function firstPickedMarker(
  items: AssetGalleryItemFragment[],
): AssetFieldValue | null {
  const first = items[0]
  return first ? markerFromGalleryItem(first) : null
}
