'use client'

import type { AssetFieldValue } from '#fields/asset/types.js'

import { AssetThumbnailFrame } from '#cms/assets/asset-thumbnail-frame.jsx'
import { isAssetValue } from '#fields/asset/helpers.js'
import { useAssetThumb } from '#fields/controls/use-asset-thumb.js'

const THUMB_SIZE = 56

function MarkerThumbnail({ marker }: { marker: AssetFieldValue }) {
  const { gone, placeholder, src, srcSet } = useAssetThumb(marker, THUMB_SIZE)
  return (
    <AssetThumbnailFrame
      src={gone ? null : src}
      srcSet={srcSet}
      placeholder={placeholder}
      category={marker.kind}
    />
  )
}

/** The thumbnail of an asset field's value; a list shows its first asset. */
export function AssetCell({ value }: { value: unknown }) {
  const marker = Array.isArray(value)
    ? value.find((entry) => isAssetValue(entry))
    : value
  return isAssetValue(marker) ? <MarkerThumbnail marker={marker} /> : null
}
