'use client'

import { useEffect } from 'react'

import type { Editor } from '@tiptap/core'

import { useIntl } from 'react-intl'

import { useLabelDragImage } from '#ui/dnd-constants'

import { messages } from './asset-node-view.lang.js'
import { onEditorView } from './on-editor-view.js'
import { selectedAssetNode } from './selected-asset-node.js'

const DRAG_LABELS = {
  image: messages.imageLabel,
  video: messages.videoLabel,
  other: messages.assetLabel,
}

/**
 * Replaces tiptap's clone of a dragged asset with the shared label drag
 * preview. The window listener runs after tiptap's node view dragstart, which
 * has already selected the dragged node.
 */
export function useAssetDragLabel(editor: Editor | null) {
  const intl = useIntl()
  const setLabelDragImage = useLabelDragImage()

  useEffect(() => {
    if (!editor) return
    const onDragStart = (event: DragEvent) => {
      const asset = selectedAssetNode(editor)
      if (!asset || !event.dataTransfer || !editor.isEditable) return
      const assetDom = editor.view.nodeDOM(asset.pos)
      if (!assetDom?.contains(event.target as Node)) return
      const label = intl.formatMessage(DRAG_LABELS[asset.attrs.kind])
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
