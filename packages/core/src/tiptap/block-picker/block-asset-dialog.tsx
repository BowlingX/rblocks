'use client'

import { useEffect, useRef } from 'react'

import type { Editor } from '@tiptap/core'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { AssetFieldValue } from '#fields/asset/types.js'

import { AssetGalleryDialog } from '#cms/assets/gallery/asset-gallery-dialog.jsx'
import { useGalleryPicker } from '#tiptap/toolbar'

export interface AssetRequest {
  accept: AssetKind[]
}

interface BlockAssetDialogProps {
  editor: Editor
  /** Opens the gallery anew with each request. */
  request: AssetRequest
  onPick: (marker: AssetFieldValue) => void
}

/**
 * The gallery an image or video block is picked from. Mounts closed and opens one
 * commit later so Base UI still plays its enter transition; closing restores
 * focus to the editor via `finalFocus`.
 */
export function BlockAssetDialog({
  editor,
  request,
  onPick,
}: BlockAssetDialogProps) {
  const editorDomRef = useRef<HTMLElement | null>(null)

  const { open, setOpen, openDialog, picker } = useGalleryPicker(
    request.accept,
    onPick,
  )

  useEffect(() => {
    openDialog()
  }, [request, openDialog])

  useEffect(() => {
    editorDomRef.current = editor.isDestroyed ? null : editor.view.dom
  }, [editor])

  return (
    <AssetGalleryDialog
      open={open}
      onOpenChange={setOpen}
      picker={picker}
      finalFocus={editorDomRef}
    />
  )
}
