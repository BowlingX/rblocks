'use client'

import { type RefObject, useCallback, useRef, useState } from 'react'

import { useEditorStore } from '../../editor-store-context.js'

/** Drags out of the popover close it a frame later, once the browser owns the drag. */
export function useAddComponentDrag() {
  const setDraggedComponentType = useEditorStore(
    (s) => s.setDraggedComponentType,
  )
  const closeAddComponent = useEditorStore((s) => s.closeAddComponent)
  const isDraggingRef = useRef(false)

  const onDragStart = useCallback(
    (type: string) => {
      setDraggedComponentType(type)
      isDraggingRef.current = true
      requestAnimationFrame(() => {
        closeAddComponent()
        isDraggingRef.current = false
      })
    },
    [setDraggedComponentType, closeAddComponent],
  )

  const onDragEnd = useCallback(() => {
    setDraggedComponentType(null)
  }, [setDraggedComponentType])

  return { isDraggingRef, onDragStart, onDragEnd }
}

/** Open state from the editor store; the last request stays shown while the popover animates out. */
export function useAddComponentOpenState(isDraggingRef: RefObject<boolean>) {
  const request = useEditorStore((s) => s.addComponent)
  const openAddComponent = useEditorStore((s) => s.openAddComponent)
  const closeAddComponent = useEditorStore((s) => s.closeAddComponent)
  const [shown, setShown] = useState(request)
  if (request && request !== shown) setShown(request)

  const onOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) openAddComponent()
      else if (!isDraggingRef.current) closeAddComponent()
    },
    [isDraggingRef, openAddComponent, closeAddComponent],
  )

  const onOpenChangeComplete = useCallback((open: boolean) => {
    if (!open) setShown(null)
  }, [])

  return {
    open: request != null,
    target: shown?.target ?? null,
    close: closeAddComponent,
    onOpenChange,
    onOpenChangeComplete,
  }
}
