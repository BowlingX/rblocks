import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { AssetGalleryAssetFragment } from '#cms/assets/gallery/operations.js'
import { useFragment as readFragment } from '#gql/fragment-masking.js'

import { assetMarker } from '../asset/helpers.js'

export function markerFromGalleryItem(
  item: AssetGalleryItemFragment | undefined,
) {
  const asset = readFragment(AssetGalleryAssetFragment, item?.asset)
  return asset ? assetMarker(asset.rowId, asset.category) : null
}
