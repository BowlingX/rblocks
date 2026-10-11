'use client'

import { useCallback, useRef } from 'react'

import { useShallow } from 'zustand/react/shallow'

import { useEditorStore } from '#editor/editor-store-context.jsx'

/**
 * Open state of the add-component popover from the editor store. A drag out
 * of the list closes it a frame later, once the browser owns the drag.
 */
export function useAddComponentPopoverState() {
  const {
    addComponent: { open, target },
    openAddComponent,
    closeAddComponent,
    setDraggedComponentType,
  } = useEditorStore(
    useShallow((s) => ({
      addComponent: s.addComponent,
      openAddComponent: s.openAddComponent,
      closeAddComponent: s.closeAddComponent,
      setDraggedComponentType: s.setDraggedComponentType,
    })),
  )
  const isDraggingRef = useRef(false)

  const onOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) openAddComponent()
      else if (!isDraggingRef.current) closeAddComponent()
    },
    [openAddComponent, closeAddComponent],
  )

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

  return { open, target, onOpenChange, onDragStart, onDragEnd }
}
