'use client'

import { memo, useCallback, useEffect, useId, useMemo, useRef } from 'react'

import { clsx } from 'clsx'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import * as iframeLayoutObserver from '../iframe-observer.js'
import { useEditorStore } from '../store.js'
import { getElementRect, getScale, scheduleAfterDomUpdate } from '../utils.js'
import { RichtextEditorContent } from './richtext-editor-content.js'
import { RichtextEditorProvider } from './richtext-editor-context.js'
import { RichtextEditorStyles } from './richtext-editor-styles.js'
import styles from './richtext-overlay.module.css'
import { useRichTextEditingStore } from './richtext-store.js'

function handleStopPropagation(e: React.MouseEvent) {
  e.stopPropagation()
}

interface RichTextEditorOverlayProps {
  doc?: PageDocument<SchemaRegistry> | null
}

export const RichTextEditorOverlay = memo(function RichTextEditorOverlay({
  doc,
}: RichTextEditorOverlayProps) {
  const {
    isEditing,
    canvasPosition,
    dimensions,
    wrapperClass,
    iframeId,
    nodeId,
    fieldPath,
  } = useRichTextEditingStore(
    useShallow((s) => ({
      isEditing: s.isEditing,
      canvasPosition: s.canvasPosition,
      dimensions: s.dimensions,
      wrapperClass: s.wrapperClass,
      iframeId: s.iframeId,
      nodeId: s.nodeId,
      fieldPath: s.fieldPath,
    })),
  )

  const stopEditing = useRichTextEditingStore((s) => s.stopEditing)
  const updatePosition = useRichTextEditingStore((s) => s.updatePosition)
  const iframes = useEditorStore((s) => s.iframes)
  const transformedElementRef = useEditorStore((s) => s.transformedElementRef)

  const editorRef = useRef<HTMLDivElement>(null)
  const editorId = useId()

  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (editorRef.current && !editorRef.current.contains(e.target as Node)) {
        stopEditing()
      }
    },
    [stopEditing],
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopEditing()
      }
    },
    [stopEditing],
  )

  const className = useMemo(
    () => clsx(styles['root'], wrapperClass),
    [wrapperClass],
  )

  const positionStyle = useMemo(
    () => ({
      left: canvasPosition?.x,
      top: canvasPosition?.y,
      width: dimensions?.width,
    }),
    [canvasPosition?.x, canvasPosition?.y, dimensions?.width],
  )

  useEffect(() => {
    if (!isEditing) return

    const controller = new AbortController()
    const signal = controller.signal

    document.addEventListener('mousedown', handleClickOutside, {
      capture: true,
      signal,
    })
    document.addEventListener('keydown', handleKeyDown, { signal })

    return () => {
      controller.abort()
    }
  }, [isEditing, handleClickOutside, handleKeyDown])

  useEffect(() => {
    if (!isEditing || !iframeId || !nodeId || !fieldPath) return

    const iframe = iframes.get(iframeId)
    const iframeEl = iframe?.iframeRef.current
    const iframeDoc = iframeEl?.contentWindow?.document
    if (!iframeDoc || !iframeEl) return

    const selector = `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`
    const element = iframeDoc.querySelector(selector) as HTMLElement | null

    if (!element) return

    const originalVisibility = element.style.visibility
    element.style.visibility = 'hidden'

    const recalculate = () => {
      const el = iframeDoc.querySelector(selector)

      if (!el) {
        stopEditing()
        return
      }

      const localRect = getElementRect(el)

      let marginOffset = { top: 0, left: 0 }
      const iframeWin = iframeEl.contentWindow
      const firstChild = el.firstElementChild
      if (firstChild && iframeWin) {
        const computed = iframeWin.getComputedStyle(firstChild)
        marginOffset = {
          top: Number.parseFloat(computed.marginTop) || 0,
          left: Number.parseFloat(computed.marginLeft) || 0,
        }
      }

      if (!transformedElementRef) return
      const canvasRect = transformedElementRef.current?.getBoundingClientRect()
      const iframeRect = iframeEl.getBoundingClientRect()
      if (!canvasRect) return

      const scale = getScale(transformedElementRef)
      const canvasX =
        (iframeRect.left - canvasRect.left) / scale +
        localRect.left -
        marginOffset.left
      const canvasY =
        (iframeRect.top - canvasRect.top) / scale +
        localRect.top -
        marginOffset.top

      updatePosition(
        { x: canvasX, y: canvasY },
        { width: localRect.width, height: localRect.height },
      )
    }

    recalculate()

    iframeLayoutObserver.subscribe(iframeId, recalculate)

    const mutationObserver = new MutationObserver(() => {
      recalculate()
    })
    mutationObserver.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    let cancelScheduled: (() => void) | null = null
    const handleStructureChange = () => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(recalculate)
    }
    doc?.tree.observe(handleStructureChange)

    return () => {
      element.style.visibility = originalVisibility
      iframeLayoutObserver.unsubscribe(iframeId, recalculate)
      mutationObserver.disconnect()
      doc?.tree.unobserve(handleStructureChange)
      cancelScheduled?.()
    }
  }, [
    isEditing,
    iframeId,
    nodeId,
    fieldPath,
    iframes,
    transformedElementRef,
    updatePosition,
    stopEditing,
    doc,
  ])

  if (!isEditing || !canvasPosition || !dimensions) return null

  return (
    <RichtextEditorProvider>
      <RichtextEditorStyles editorId={editorId} />
      <div
        role="presentation"
        ref={editorRef}
        id={editorId}
        className={className}
        style={positionStyle}
        onMouseDown={handleStopPropagation}
        onClick={handleStopPropagation}
      >
        <RichtextEditorContent />
      </div>
    </RichtextEditorProvider>
  )
})
