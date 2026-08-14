'use client'

import { useCallback, useMemo, useState } from 'react'

import type { AssetKind } from '#cms/assets'
import type { AssetGalleryPickerConfig } from '#cms/assets/gallery'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import type { AssetFieldValue } from '../asset/types.js'

import { markerFromGalleryItem } from './asset-picker-shared.js'

export interface AssetGalleryAppendOptions {
  accept?: AssetKind[]
  maxItems?: number
}

/** The gallery half of the list picker: the cap, the picker config and the append. */
export function useAssetGalleryAppend(
  markers: readonly AssetFieldValue[],
  onChange: (next: AssetFieldValue[]) => void,
  { accept, maxItems }: AssetGalleryAppendOptions = {},
) {
  const [open, setOpen] = useState(false)

  const handleConfirm = useCallback(
    (items: AssetGalleryItemFragment[]) => {
      const existing = new Set(markers.map((marker) => marker.id))
      const merged = [...markers]
      for (const item of items) {
        const marker = markerFromGalleryItem(item)
        if (!marker || existing.has(marker.id)) continue
        merged.push(marker)
        existing.add(marker.id)
      }
      onChange(maxItems == null ? merged : merged.slice(0, maxItems))
    },
    [markers, maxItems, onChange],
  )

  const remaining =
    maxItems == null ? undefined : Math.max(0, maxItems - markers.length)
  const picker = useMemo<AssetGalleryPickerConfig>(
    () => ({
      mode: 'multi',
      accept,
      maxSelectable: remaining,
      disabledAssetIds: markers.map((marker) => marker.id),
      onConfirm: handleConfirm,
    }),
    [accept, remaining, markers, handleConfirm],
  )

  return {
    atCap: remaining === 0,
    open: useCallback(() => setOpen(true), []),
    /** Feeds `AssetGalleryDialog` directly, beside the caller's `finalFocus`. */
    dialogProps: { open, onOpenChange: setOpen, picker },
  }
}
