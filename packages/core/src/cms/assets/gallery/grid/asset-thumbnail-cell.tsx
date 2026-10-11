'use client'

import type { AssetGalleryAssetFragment as AssetGalleryAssetData } from '#gql/graphql.js'

import { AssetThumbnailFrame } from '#cms/assets/asset-thumbnail-frame.jsx'
import { thumbhashPlaceholderStyle } from '#cms/assets/thumbhash-placeholder.js'

import { assetThumbhash } from '../asset-media.js'

export interface AssetThumbnailCellProps {
  /** Unmasked gallery asset. Renders the generic file icon when null. */
  asset: AssetGalleryAssetData | null | undefined
}

/** Small grid thumbnail of a gallery asset over its thumbhash placeholder. */
export function AssetThumbnailCell({ asset }: AssetThumbnailCellProps) {
  return (
    <AssetThumbnailFrame
      src={asset?.thumbnailUrl}
      placeholder={thumbhashPlaceholderStyle(
        asset ? assetThumbhash(asset) : null,
      )}
      category={asset?.category}
    />
  )
}
