'use client'

import { type RefObject, useEffect } from 'react'

import { useCanvasControls } from '#ui/canvas'

import { useEditorStoreApi } from '../editor-store-context.js'
import { getScale } from '../utils.js'

export function useGestureForwarding(
  iframeRef: RefObject<HTMLIFrameElement | null>,
  interactive: boolean,
) {
  const { attachGestureListeners } = useCanvasControls()
  const store = useEditorStoreApi()
  useEffect(() => {
    if (!interactive) return
    const iframe = iframeRef.current
    const iframeDoc = iframe?.contentDocument
    if (!iframe || !iframeDoc) return

    const translateClient = (clientX: number, clientY: number) => {
      const iframeRect = iframe.getBoundingClientRect()
      const transformedElementRef = store.getState().transformedElementRef
      const scale = transformedElementRef ? getScale(transformedElementRef) : 1
      return {
        x: iframeRect.left + clientX * scale,
        y: iframeRect.top + clientY * scale,
      }
    }
    return attachGestureListeners(iframeDoc, translateClient)
  }, [iframeRef, interactive, attachGestureListeners, store])
}
