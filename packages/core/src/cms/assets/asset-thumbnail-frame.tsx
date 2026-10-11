'use client'

import type { CSSProperties } from 'react'

import type { AssetCategory } from '#gql/graphql.js'

import { AssetCategoryIcon } from '#cms/assets/gallery/asset-category-icon.jsx'

import styles from './asset-thumbnail-frame.module.css'

export interface AssetThumbnailFrameProps {
  src?: string | null
  srcSet?: string
  /** Shown behind the image while it loads, e.g. a thumbhash. */
  placeholder?: CSSProperties
  /** Picks the icon shown without an image. */
  category?: AssetCategory | null
}

/** A small 4:3 asset thumbnail for list rows: a lazily loaded image, or the category icon. */
export function AssetThumbnailFrame({
  src,
  srcSet,
  placeholder,
  category,
}: AssetThumbnailFrameProps) {
  return (
    <span className={styles['thumb']} style={placeholder}>
      {src ? (
        // oxlint-disable-next-line next/no-img-element
        <img
          alt=""
          src={src}
          srcSet={srcSet}
          loading="lazy"
          decoding="async"
          className={styles['image']}
        />
      ) : (
        <AssetCategoryIcon
          category={category}
          aria-hidden="true"
          className={styles['icon']}
        />
      )}
    </span>
  )
}
