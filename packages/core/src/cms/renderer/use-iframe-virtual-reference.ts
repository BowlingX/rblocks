'use client'

import { useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/react'

import { useEditorStoreApi } from '#editor/editor-store-context.jsx'
import { getScale } from '#editor/utils.js'
import {
  buildIframeVirtualElement,
  type VirtualElement,
} from '#tiptap/bubble-menu'

export function useIframeVirtualReference(editor: Editor | null): {
  getReferencedVirtualElement: (() => VirtualElement | null) | undefined
  getReferenceScale: () => number
} {
  const store = useEditorStoreApi()

  const getReferencedVirtualElement = useMemo(() => {
    if (!editor) return
    return () => {
      if (editor.isDestroyed) return null
      const iframeWin = editor.view.dom.ownerDocument.defaultView
      const iframeEl = iframeWin?.frameElement as HTMLIFrameElement | null
      if (!iframeEl) return null
      return buildIframeVirtualElement({
        editor,
        iframeEl,
        getScale: () => getScale(store.getState()),
      })
    }
  }, [editor, store])

  const getReferenceScale = useCallback(
    () => getScale(store.getState()),
    [store],
  )

  return { getReferencedVirtualElement, getReferenceScale }
}
