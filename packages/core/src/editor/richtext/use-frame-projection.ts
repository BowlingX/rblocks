'use client'

import { useCallback } from 'react'

import type { Editor } from '@tiptap/react'

import { frameProjection, type ProjectRect } from '#tiptap/bubble-menu'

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
      return frame ? frameProjection(frame, getReferenceScale)(rect) : rect
    },
    [editor, getReferenceScale],
  )

  return { projectRect, getReferenceScale }
}
