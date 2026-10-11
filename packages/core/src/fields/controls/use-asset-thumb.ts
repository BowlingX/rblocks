'use client'

import type { AssetFieldValue } from '#fields/asset/types.js'

import {
  assetProxyUrl,
  assetThumbOptions,
  thumbhashPlaceholderStyle,
} from '#cms/assets'
import {
  useAssetGone,
  useAssetRecord,
} from '#cms/assets/asset-records-context.js'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'
import { placementEditChain } from '#fields/asset/helpers.js'

/** Thumbnail sources of an asset field's value at `size` CSS pixels, with its edits applied; images only, once the record loaded. */
export function useAssetThumb(marker: AssetFieldValue, size: number) {
  const base = useAssetProxyBase()
  const gone = useAssetGone(marker.id)
  const record = useAssetRecord(marker.id)
  const placeholder = thumbhashPlaceholderStyle(record?.thumbhash)
  if (marker.kind !== 'image' || record === undefined) {
    return { gone, placeholder, src: undefined, srcSet: undefined }
  }
  const edit = placementEditChain(marker)
  const url = (dpr: number) =>
    assetProxyUrl(
      marker.id,
      [edit, assetThumbOptions(size, dpr)].filter(Boolean).join('/'),
      base,
      { version: record?.updatedAt },
    )
  const src = url(1)
  return { gone, placeholder, src, srcSet: `${src} 1x, ${url(2)} 2x` }
}
