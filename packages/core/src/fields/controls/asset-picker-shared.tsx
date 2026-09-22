'use client'

import { ImagePlus } from 'lucide-react'

import {
  assetProxyUrl,
  assetThumbOptions,
  thumbhashPlaceholderStyle,
} from '#cms/assets'
import {
  useAssetGone,
  useAssetRecord,
} from '#cms/assets/asset-records-context.js'
import { assetCategoryIcon } from '#cms/assets/gallery/asset-media.js'
import { GoneAsset } from '#cms/assets/gone-asset.jsx'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'

import type { AssetFieldValue } from '../asset/types.js'

import { placementEditChain } from '../asset/helpers.js'
import {
  AssetChipActions,
  type AssetChipActionsProps,
} from './asset-chip-actions.js'
import styles from './asset-picker.module.css'

const THUMB_SIZE = 64

export function AssetThumb({
  marker,
  size = THUMB_SIZE,
}: {
  marker: AssetFieldValue
  size?: number
}) {
  const base = useAssetProxyBase()
  const gone = useAssetGone(marker.id)
  const record = useAssetRecord(marker.id)
  const style = thumbhashPlaceholderStyle(record?.thumbhash)

  if (gone) return <GoneAsset compact className={styles['thumbIcon']} />

  if (marker.kind === 'image') {
    const edit = placementEditChain(marker)
    const url = (dpr: number) =>
      assetProxyUrl(
        marker.id,
        [edit, assetThumbOptions(size, dpr)].filter(Boolean).join('/'),
        base,
        { version: record?.updatedAt },
      )
    const src = record === undefined ? undefined : url(1)
    return (
      // oxlint-disable-next-line next/no-img-element
      <img
        className={styles['thumb']}
        src={src}
        srcSet={src && `${src} 1x, ${url(2)} 2x`}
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

export function AssetChip(props: AssetChipActionsProps) {
  return (
    <div className={styles['chip']}>
      <AssetThumb marker={props.marker} />
      <AssetChipActions {...props} />
    </div>
  )
}
