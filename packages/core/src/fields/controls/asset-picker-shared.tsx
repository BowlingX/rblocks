'use client'

import { ImagePlus } from 'lucide-react'

import { AssetCategoryIcon } from '#cms/assets/gallery/asset-category-icon.jsx'
import { GoneAsset } from '#cms/assets/gone-asset.jsx'

import type { AssetFieldValue } from '../asset/types.js'

import {
  AssetChipActions,
  type AssetChipActionsProps,
} from './asset-chip-actions.js'
import styles from './asset-picker.module.css'
import { useAssetThumb } from './use-asset-thumb.js'

const THUMB_SIZE = 64

export function AssetThumb({
  marker,
  size = THUMB_SIZE,
}: {
  marker: AssetFieldValue
  size?: number
}) {
  const { gone, placeholder, src, srcSet } = useAssetThumb(marker, size)

  if (gone) return <GoneAsset compact className={styles['thumbIcon']} />

  if (marker.kind === 'image') {
    return (
      // oxlint-disable-next-line next/no-img-element
      <img
        className={styles['thumb']}
        src={src}
        srcSet={srcSet}
        alt=""
        loading="lazy"
        style={placeholder}
      />
    )
  }

  return (
    <div className={styles['thumbIcon']} aria-hidden>
      <AssetCategoryIcon category={marker.kind} />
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

export function AssetChip(props: AssetChipActionsProps) {
  return (
    <div className={styles['chip']}>
      <AssetThumb marker={props.marker} />
      <AssetChipActions {...props} />
    </div>
  )
}
