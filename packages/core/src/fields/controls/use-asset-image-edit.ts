'use client'

import { useCallback, useState } from 'react'

import type { ImageEditFeatures, ImageEditValue } from '#cms/assets/image-edit'

import { EMPTY_IMAGE_EDIT } from '#cms/assets/image-edit'

import type { AssetFieldValue } from '../asset/types.js'

import {
  applyEditToMarker,
  offersImageEdit,
  toImageEditValue,
} from './asset-edit-value.js'

/** Snapshotted at open, so Apply writes only what the dialog changed onto the live marker. */
interface EditTarget {
  index: number
  id: string
  value: ImageEditValue
}

/** Hosts one image-edit dialog for a control, addressing entries by index; `open` is absent when the field offers nothing to edit. */
export function useAssetImageEdit(
  markers: readonly AssetFieldValue[],
  onEdited: (index: number, marker: AssetFieldValue) => void,
  features: ImageEditFeatures = {},
) {
  const [target, setTarget] = useState<EditTarget | null>(null)
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(0)

  const openAt = useCallback(
    (index: number) => {
      const marker = markers[index]
      if (!marker) return
      setTarget({ index, id: marker.id, value: toImageEditValue(marker) })
      setSession((current) => current + 1)
      setOpen(true)
    },
    [markers],
  )

  const apply = useCallback(
    (edit: ImageEditValue) => {
      if (!target) return
      const index =
        markers[target.index]?.id === target.id
          ? target.index
          : markers.findIndex((marker) => marker.id === target.id)
      const live = markers[index]
      if (!live) return
      const marker = applyEditToMarker(live, edit, target.value)
      if (marker !== live) onEdited(index, marker)
    },
    [target, markers, onEdited],
  )

  return {
    /** Feeds `ImageEditDialog` directly. */
    dialogProps: {
      assetId: target?.id ?? null,
      value: target?.value ?? EMPTY_IMAGE_EDIT,
      onApply: apply,
      open,
      onOpenChange: setOpen,
      session,
      imageEdit: features.imageEdit,
      caption: features.caption,
      overrides: features.overrides,
    },
    open: offersImageEdit(features) ? openAt : undefined,
  }
}
