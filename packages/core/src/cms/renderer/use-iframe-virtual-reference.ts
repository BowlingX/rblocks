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
      const ref = store.getState().transformedElementRef
      return buildIframeVirtualElement({
        editor,
        iframeEl,
        getScale: () => (ref ? getScale(ref) : 1),
      })
    }
  }, [editor, store])

  const getReferenceScale = useCallback(() => {
    const ref = store.getState().transformedElementRef
    return ref ? getScale(ref) : 1
  }, [store])

  return { getReferencedVirtualElement, getReferenceScale }
}
