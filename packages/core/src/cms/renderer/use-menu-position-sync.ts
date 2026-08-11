'use client'

import { useEffect, useRef } from 'react'

import type { Editor } from '@tiptap/react'

import { useEditorStoreApi } from '#editor/editor-store-context.jsx'
import { scheduleAfterDomUpdate } from '#editor/utils.js'
import { type RichtextMenuKeys, dispatchMenuMeta } from '#tiptap/bubble-menu'

interface UseMenuPositionSyncParams {
  editor: Editor | null
  isActive: boolean
  isCanvasTransforming: boolean
  keys: RichtextMenuKeys
}

export function useMenuPositionSync({
  editor,
  isActive,
  isCanvasTransforming,
  keys,
}: UseMenuPositionSyncParams) {
  const store = useEditorStoreApi()
  const wasTransformingRef = useRef(false)

  useEffect(() => {
    const wasTransforming = wasTransformingRef.current
    wasTransformingRef.current = isCanvasTransforming
    if (!isActive || !editor || isCanvasTransforming || !wasTransforming) {
      return
    }
    dispatchMenuMeta(editor, keys, 'updatePosition')
  }, [isActive, editor, isCanvasTransforming, keys])

  useEffect(() => {
    if (!isActive || !editor || isCanvasTransforming) return
    const canvasEl = store.getState().transformedElementRef?.current
    if (!canvasEl) return
    let cancelScheduled: (() => void) | null = null
    // Instant transforms (menu zoom, reset view) never toggle
    // isCanvasTransforming; gesture transforms are handled by the
    // trailing-edge effect above while this observer is disconnected
    const observer = new MutationObserver(() => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(() => {
        if (editor.isDestroyed) return
        dispatchMenuMeta(editor, keys, 'updatePosition')
      })
    })
    observer.observe(canvasEl, {
      attributes: true,
      attributeFilter: ['style'],
    })
    return () => {
      observer.disconnect()
      cancelScheduled?.()
    }
  }, [isActive, editor, isCanvasTransforming, keys, store])
}
