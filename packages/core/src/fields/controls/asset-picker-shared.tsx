'use client'

import { ImageOff, ImagePlus } from 'lucide-react'
import { useIntl } from 'react-intl'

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
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'
import { VisuallyHidden } from '#ui/visually-hidden'

import type { AssetFieldValue } from '../asset/types.js'

import {
  AssetChipActions,
  type AssetChipActionsProps,
} from './asset-chip-actions.js'
import { messages } from './asset-picker.lang.js'
import styles from './asset-picker.module.css'

const THUMB_SIZE = 64

export function AssetThumb({
  marker,
  size = THUMB_SIZE,
}: {
  marker: AssetFieldValue
  size?: number
}) {
  const intl = useIntl()
  const base = useAssetProxyBase()
  const gone = useAssetGone(marker.id)
  const style = thumbhashPlaceholderStyle(useAssetRecord(marker.id)?.thumbhash)

  if (gone) {
    const label = intl.formatMessage(messages.assetGone)
    return (
      <div className={styles['thumbIcon']} title={label}>
        <ImageOff aria-hidden />
        <VisuallyHidden>{label}</VisuallyHidden>
      </div>
    )
  }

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

export function AssetChip(props: AssetChipActionsProps) {
  return (
    <div className={styles['chip']}>
      <AssetThumb marker={props.marker} />
      <AssetChipActions {...props} />
    </div>
  )
}
