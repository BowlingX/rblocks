'use client'

import { type CSSProperties, useMemo } from 'react'

import { File, Film, Image } from 'lucide-react'

import type { AssetGalleryAssetFragment as AssetGalleryAssetData } from '#gql/graphql.js'

import { thumbhashToDataUrl } from '../../thumbhash-placeholder.js'
import styles from './styles.module.css'

export function assetCategoryIcon(
  category: AssetGalleryAssetData['category'] | null | undefined,
) {
  if (category === 'image') return Image
  if (category === 'video') return Film
  return File
}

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
  const thumbhash =
    asset?.__typename === 'ImageAsset' ? (asset.thumbhash ?? null) : null

  const placeholderStyle = useMemo<CSSProperties | undefined>(() => {
    const dataUrl = thumbhashToDataUrl(thumbhash)
    return dataUrl ? { backgroundImage: `url(${dataUrl})` } : undefined
  }, [thumbhash])

  const Icon = assetCategoryIcon(asset?.category)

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
        <Icon aria-hidden="true" className={styles['thumbIcon']} />
      )}
    </span>
  )
}
