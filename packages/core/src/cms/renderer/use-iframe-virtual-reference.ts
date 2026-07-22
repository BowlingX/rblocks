'use client'

import { useCallback, useMemo } from 'react'

import type { Editor } from '@tiptap/react'

import { useEditorStore } from '#editor/store.js'
import { getScale } from '#editor/utils.js'
import {
  buildIframeVirtualElement,
  type VirtualElement,
} from '#tiptap/bubble-menu'

export function useIframeVirtualReference(editor: Editor | null): {
  getReferencedVirtualElement: (() => VirtualElement | null) | undefined
  getReferenceScale: () => number
} {
  const getReferencedVirtualElement = useMemo(() => {
    if (!editor) return
    return () => {
      if (editor.isDestroyed) return null
      const iframeWin = editor.view.dom.ownerDocument.defaultView
      const iframeEl = iframeWin?.frameElement as HTMLIFrameElement | null
      if (!iframeEl) return null
      const ref = useEditorStore.getState().transformedElementRef
      return buildIframeVirtualElement({
        editor,
        iframeEl,
        getScale: () => (ref ? getScale(ref) : 1),
      })
    }
  }, [editor])

  const getReferenceScale = useCallback(() => {
    const ref = useEditorStore.getState().transformedElementRef
    return ref ? getScale(ref) : 1
  }, [])

  return { getReferencedVirtualElement, getReferenceScale }
}
