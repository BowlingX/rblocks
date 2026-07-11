'use client'

import { type CSSProperties, useCallback, useMemo } from 'react'

import { ImagePlus, X } from 'lucide-react'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import {
  assetProxyUrl,
  assetThumbOptions,
  thumbhashToDataUrl,
} from '#cms/assets'
import { assetCategoryIcon } from '#cms/assets/gallery/grid/asset-thumbnail-cell.jsx'
import { AssetGalleryAssetFragment } from '#cms/assets/gallery/operations.js'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'
import { useFragment as readFragment } from '#gql/fragment-masking.js'
import { IconButton } from '#ui/icon-button'

import type { AssetFieldValue } from '../asset/types.js'

import { assetMarker } from '../asset/helpers.js'
import styles from './asset-picker.module.css'

const THUMB_SIZE = 64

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

export function AssetThumb({
  marker,
  size = THUMB_SIZE,
}: {
  marker: AssetFieldValue
  size?: number
}) {
  const base = useAssetProxyBase()
  const placeholder = thumbhashToDataUrl(marker.thumbhash)
  const style = useMemo<CSSProperties | undefined>(
    () =>
      placeholder ? { backgroundImage: `url(${placeholder})` } : undefined,
    [placeholder],
  )

  if (marker.kind === 'image') {
    const src = assetProxyUrl(marker.id, assetThumbOptions(size), base)
    const src2x = assetProxyUrl(marker.id, assetThumbOptions(size, 2), base)
    return (
      // oxlint-disable-next-line next/no-img-element
      <img
        className={styles['thumb']}
        src={src}
        srcSet={`${src} 1x, ${src2x} 2x`}
        alt=""
        loading="lazy"
        style={style}
      />
    )
  }

  const Icon = assetCategoryIcon(marker.kind)
  return (
    <div className={styles['thumbIcon']} aria-hidden>
      <Icon />
    </div>
  )
}

export function PickTileContent({ label }: { label: string }) {
  return (
    <>
      <ImagePlus aria-hidden />
      <span>{label}</span>
    </>
  )
}

export function AssetChip({
  marker,
  removeLabel,
  onRemove,
  disabled,
}: {
  marker: AssetFieldValue
  removeLabel: string
  onRemove?: (assetId: string) => void
  disabled?: boolean
}) {
  const handleRemove = useCallback(
    () => onRemove?.(marker.id),
    [onRemove, marker.id],
  )
  return (
    <div className={styles['chip']}>
      <AssetThumb marker={marker} />
      {onRemove ? (
        <IconButton
          className={styles['chipRemove']}
          variant="secondary"
          aria-label={removeLabel}
          onClick={handleRemove}
          disabled={disabled}
        >
          <X />
        </IconButton>
      ) : null}
    </div>
  )
}
