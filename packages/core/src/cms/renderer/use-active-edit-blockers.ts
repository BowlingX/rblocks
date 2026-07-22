'use client'

import { useEffect } from 'react'

import type { Editor } from '@tiptap/react'

import { useRichTextEditingStore } from '#editor/richtext/richtext-store.js'

export function useActiveEditBlockers(
  editor: Editor | null,
  isActive: boolean,
) {
  useEffect(() => {
    if (!isActive || !editor || editor.isDestroyed) return
    const ownerDoc = editor.view.dom.ownerDocument
    const controller = new AbortController()
    const fieldNode = editor.view.dom.closest('[data-richtext-field]')
    if (fieldNode) {
      // Make sure that links, buttons or other elements do not react on any clicks while edited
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
          useRichTextEditingStore.getState().stopEditing()
        }
      },
      { signal: controller.signal },
    )
    return () => controller.abort()
  }, [isActive, editor])
}
