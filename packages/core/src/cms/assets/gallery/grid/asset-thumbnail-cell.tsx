'use client'

import type { AssetGalleryAssetFragment as AssetGalleryAssetData } from '#gql/graphql.js'

import { thumbhashPlaceholderStyle } from '#cms/assets/thumbhash-placeholder.js'

import { AssetCategoryIcon } from '../asset-category-icon.js'
import { assetThumbhash } from '../asset-media.js'
import styles from './styles.module.css'

export interface AssetThumbnailCellProps {
  /** Unmasked gallery asset. Renders the generic file icon when null. */
  asset: AssetGalleryAssetData | null | undefined
}

/**
 * Small grid thumbnail: a lazily loaded image over its thumbhash placeholder,
 * falling back to a category icon when no thumbnail is available.
 */
export function AssetThumbnailCell({ asset }: AssetThumbnailCellProps) {
  const thumbnailUrl = asset?.thumbnailUrl ?? null
  const placeholderStyle = thumbhashPlaceholderStyle(
    asset ? assetThumbhash(asset) : null,
  )

  return (
    <span className={styles['thumb']} style={placeholderStyle}>
      {thumbnailUrl ? (
        // oxlint-disable-next-line next/no-img-element
        <img
          alt=""
          src={thumbnailUrl}
          loading="lazy"
          decoding="async"
          className={styles['thumbImage']}
        />
      ) : (
        <AssetCategoryIcon
          category={asset?.category}
          aria-hidden="true"
          className={styles['thumbIcon']}
        />
      )}
    </span>
  )
}
