'use client'

import { useCallback, useState } from 'react'

import type { ImageEditValue } from '#cms/assets/image-edit'

import { EMPTY_IMAGE_EDIT } from '#cms/assets/image-edit'

import type { AssetFieldValue } from '../asset/types.js'

import {
  applyEditToMarker,
  intrinsicSizeOf,
  toImageEditValue,
} from './asset-edit-value.js'

/** Hosts one image-edit dialog for a control, addressing entries by index. */
export function useAssetImageEdit(
  markers: readonly AssetFieldValue[],
  onEdited: (index: number, marker: AssetFieldValue) => void,
  imageEdit?: boolean,
) {
  const [index, setIndex] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(0)
  const target = index === null ? undefined : markers[index]

  const openAt = useCallback((next: number) => {
    setIndex(next)
    setSession((current) => current + 1)
    setOpen(true)
  }, [])

  const apply = useCallback(
    (edit: ImageEditValue) => {
      if (index === null || !target) return
      const marker = applyEditToMarker(target, edit)
      if (marker !== target) onEdited(index, marker)
    },
    [index, target, onEdited],
  )

  return {
    /** Feeds `ImageEditDialog` directly. */
    dialogProps: {
      assetId: target?.id ?? null,
      intrinsicSize: target ? intrinsicSizeOf(target) : null,
      thumbhash: target?.thumbhash,
      value: target ? toImageEditValue(target) : EMPTY_IMAGE_EDIT,
      onApply: apply,
      open,
      onOpenChange: setOpen,
      session,
    },
    open: imageEdit === false ? undefined : openAt,
  }
}
