'use client'

import { useCallback, useEffect, useRef } from 'react'

import type { Editor } from '@tiptap/core'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { AssetFieldValue } from '#fields/asset/types.js'

import { AssetGalleryDialog } from '#cms/assets/gallery/asset-gallery-dialog.jsx'
import { useGalleryPicker } from '#tiptap/toolbar'

export interface SlashAssetRequest {
  accept: AssetKind[]
}

interface SlashAssetDialogProps {
  editor: Editor
  request: SlashAssetRequest
}

/**
 * Gallery picker for slash asset commands. Mounts closed and opens one
 * commit later so Base UI still plays its enter transition; closing restores
 * focus to the editor via `finalFocus`.
 */
export function SlashAssetDialog({ editor, request }: SlashAssetDialogProps) {
  const editorDomRef = useRef<HTMLElement | null>(null)

  const handlePick = useCallback(
    (marker: AssetFieldValue) => {
      editor.chain().focus().insertAsset(marker).run()
    },
    [editor],
  )
  const { open, setOpen, openDialog, picker } = useGalleryPicker(
    request.accept,
    handlePick,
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
