'use client'

import { useCallback } from 'react'

import type { Editor } from '@tiptap/react'

import type { ProjectRect } from '#tiptap/bubble-menu'

import { useEditorStoreApi } from '../editor-store-context.js'
import { getScale } from '../utils.js'

/** Places menus outside the canvas beside the text of an editor in one of its frames. */
export function useFrameProjection(editor: Editor) {
  const store = useEditorStoreApi()

  const getReferenceScale = useCallback(
    () => getScale(store.getState()),
    [store],
  )

  const projectRect = useCallback<ProjectRect>(
    (rect) => {
      const frame = editor.view.dom.ownerDocument.defaultView?.frameElement
      if (!frame) return rect
      const { left, top } = frame.getBoundingClientRect()
      const scale = getReferenceScale()
      return new DOMRect(
        left + rect.x * scale,
        top + rect.y * scale,
        rect.width * scale,
        rect.height * scale,
      )
    },
    [editor, getReferenceScale],
  )

  return { projectRect, getReferenceScale }
}
