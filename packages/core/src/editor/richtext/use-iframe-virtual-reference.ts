'use client'

import { useCallback } from 'react'

import type { Editor } from '@tiptap/react'

import {
  buildIframeVirtualElement,
  type VirtualElement,
} from '#tiptap/bubble-menu'

import { useEditorStoreApi } from '../editor-store-context.js'
import { getScale } from '../utils.js'

/** Positions menus of an editor inside a canvas frame against its selection on the scaled canvas. */
export function useIframeVirtualReference(editor: Editor): {
  getReferencedVirtualElement: () => VirtualElement | null
  getReferenceScale: () => number
} {
  const store = useEditorStoreApi()

  const getReferencedVirtualElement = useCallback(() => {
    if (editor.isDestroyed) return null
    const iframeWin = editor.view.dom.ownerDocument.defaultView
    const iframeEl = iframeWin?.frameElement as HTMLIFrameElement | null
    if (!iframeEl) return null
    return buildIframeVirtualElement({
      editor,
      iframeEl,
      getScale: () => getScale(store.getState()),
    })
  }, [editor, store])

  const getReferenceScale = useCallback(
    () => getScale(store.getState()),
    [store],
  )

  return { getReferencedVirtualElement, getReferenceScale }
}
