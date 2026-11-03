'use client'

import type { RichTextActivationFieldProps } from '#cms'

import { useIframeId } from '#frame'
import { useSlashPlaceholder } from '#tiptap/slash'

import {
  useRichTextEditingStore,
  useRichTextEditingStoreApi,
} from './richtext-store-context.js'

/** A field on the canvas is active while the rich-text editing store targets it in its frame; Escape stops editing. */
export function CanvasRichTextField({
  nodeId,
  fieldPath,
  singleBlock,
  assets,
  children,
}: RichTextActivationFieldProps) {
  const iframeId = useIframeId()
  const active = useRichTextEditingStore(
    (s) =>
      s.isEditing &&
      s.iframeId === iframeId &&
      s.nodeId === nodeId &&
      s.fieldPath === fieldPath,
  )
  const slashHint = useSlashPlaceholder({ singleBlock, assets })
  const onExit = useRichTextEditingStoreApi().getState().stopEditing
  return children({ active, slashHint, onExit })
}
