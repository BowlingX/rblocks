'use client'

import { useCallback, useMemo, useState } from 'react'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { AssetGalleryPickerConfig } from '#cms/assets/gallery/gallery-selection.js'
import type { AssetFieldValue } from '#fields/asset/types.js'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { markerFromGalleryItem } from '#fields/controls/gallery-item-marker.js'

export function useGalleryPicker(
  accept: AssetKind[] | undefined,
  onPick: (marker: AssetFieldValue) => void,
) {
  const [open, setOpen] = useState(false)

  const handleConfirm = useCallback(
    (items: AssetGalleryItemFragment[]) => {
      const marker = markerFromGalleryItem(items[0])
      if (marker) onPick(marker)
    },
    [onPick],
  )

  const picker = useMemo<AssetGalleryPickerConfig>(
    () => ({ mode: 'single', accept, onConfirm: handleConfirm }),
    [accept, handleConfirm],
  )

  const openDialog = useCallback(() => setOpen(true), [])

  return { open, setOpen, openDialog, picker }
}
