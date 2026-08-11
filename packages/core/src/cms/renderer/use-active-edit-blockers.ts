'use client'

import { useEffect } from 'react'

import type { Editor } from '@tiptap/react'

import { useRichTextEditingStoreApi } from '#editor/richtext/richtext-store-context.jsx'

export function useActiveEditBlockers(
  editor: Editor | null,
  isActive: boolean,
) {
  const richTextStore = useRichTextEditingStoreApi()
  useEffect(() => {
    if (!isActive || !editor || editor.isDestroyed) return
    const ownerDoc = editor.view.dom.ownerDocument
    const controller = new AbortController()
    const fieldNode = editor.view.dom.closest('[data-richtext-field]')
    if (fieldNode) {
      // TODO: Block more events?
      fieldNode.parentElement?.addEventListener(
        'click',
        (e) => {
          e.preventDefault()
          e.stopPropagation()
        },
        { signal: controller.signal },
      )
    }
    ownerDoc.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Tab') {
          e.preventDefault()
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          richTextStore.getState().stopEditing()
        }
      },
      { signal: controller.signal },
    )
    return () => controller.abort()
  }, [isActive, editor, richTextStore])
}
