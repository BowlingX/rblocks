'use client'

import { useEffect } from 'react'

import type { Editor } from '@tiptap/core'

import { useIntl } from 'react-intl'

import { useLabelDragImage } from '#ui/dnd-constants'

import { ASSET_NODE_NAME, toKind } from './asset-attrs.js'
import { messages } from './asset-node-view.lang.js'
import { onEditorView } from './on-editor-view.js'

const DRAG_LABELS = {
  image: messages.imageLabel,
  video: messages.videoLabel,
  other: messages.assetLabel,
}

function draggedAssetKind(editor: Editor) {
  const content = editor.view.dragging?.slice.content
  const node = content?.childCount === 1 ? content.firstChild : null
  return node?.type.name === ASSET_NODE_NAME ? toKind(node.attrs['kind']) : null
}

/**
 * Replaces the snapshot of a dragged asset with the shared label drag preview.
 * The window listener runs after ProseMirror's dragstart, which records the
 * dragged node whether or not it was selected.
 */
export function useAssetDragLabel(editor: Editor | null) {
  const intl = useIntl()
  const setLabelDragImage = useLabelDragImage()

  useEffect(() => {
    if (!editor) return
    const onDragStart = (event: DragEvent) => {
      if (!event.dataTransfer || !editor.isEditable) return
      if (!editor.view.dom.contains(event.target as Node)) return
      const kind = draggedAssetKind(editor)
      if (!kind) return
      const label = intl.formatMessage(DRAG_LABELS[kind])
      setLabelDragImage(event.dataTransfer, label)
    }
    return onEditorView(editor, (dom) => {
      const controller = new AbortController()
      dom.ownerDocument.defaultView?.addEventListener(
        'dragstart',
        onDragStart,
        {
          signal: controller.signal,
        },
      )
      return () => controller.abort()
    })
  }, [editor, intl, setLabelDragImage])
}
