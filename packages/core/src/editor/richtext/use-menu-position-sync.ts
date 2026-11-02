'use client'

import { useEffect, useRef } from 'react'

import type { Editor } from '@tiptap/react'

import { type RichtextMenuKeys, dispatchMenuMeta } from '#tiptap/bubble-menu'
import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

import { useEditorStoreApi } from '../editor-store-context.js'

interface UseMenuPositionSyncParams {
  editor: Editor
  isCanvasTransforming: boolean
  keys: RichtextMenuKeys
}

/** Repositions the menus of the active editor after the canvas moved. */
export function useMenuPositionSync({
  editor,
  isCanvasTransforming,
  keys,
}: UseMenuPositionSyncParams) {
  const store = useEditorStoreApi()
  const wasTransformingRef = useRef(false)

  useEffect(() => {
    const wasTransforming = wasTransformingRef.current
    wasTransformingRef.current = isCanvasTransforming
    if (isCanvasTransforming || !wasTransforming) return
    dispatchMenuMeta(editor, keys, 'updatePosition')
  }, [editor, isCanvasTransforming, keys])

  useEffect(() => {
    if (isCanvasTransforming) return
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
  }, [editor, isCanvasTransforming, keys, store])
}
