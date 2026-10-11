'use client'

import { type RefObject, useCallback, useRef } from 'react'

import { useEditorStore } from '#editor/editor-store-context.jsx'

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

/** Open state from the editor store; a drag out of the list keeps it open until the drag owns the pointer. */
export function useAddComponentOpenState(isDraggingRef: RefObject<boolean>) {
  const { open, target } = useEditorStore((s) => s.addComponent)
  const openAddComponent = useEditorStore((s) => s.openAddComponent)
  const closeAddComponent = useEditorStore((s) => s.closeAddComponent)

  const onOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) openAddComponent()
      else if (!isDraggingRef.current) closeAddComponent()
    },
    [isDraggingRef, openAddComponent, closeAddComponent],
  )

  return { open, target, onOpenChange }
}
