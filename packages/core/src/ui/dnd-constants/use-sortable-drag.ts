'use client'

import { useCallback, useState } from 'react'

import {
  type DragEndEvent,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'

const POINTER_SENSOR_OPTIONS = { activationConstraint: { distance: 8 } }

const KEYBOARD_SENSOR_OPTIONS = {
  coordinateGetter: sortableKeyboardCoordinates,
}

/**
 * A sortable list keyed by `ids`: the dragged id, and the `DndContext` props
 * that call `onMove` with list indices once a drag ends on another item. A drag
 * starts after 8px; the keyboard moves between items.
 */
export function useSortableDrag(
  ids: readonly string[],
  onMove: (from: number, to: number) => void,
) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, KEYBOARD_SENSOR_OPTIONS),
  )
  const onDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(String(event.active.id))
  }, [])
  const onDragCancel = useCallback(() => setActiveId(null), [])
  const onDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      setActiveId(null)
      const from = ids.indexOf(String(active.id))
      const to = over ? ids.indexOf(String(over.id)) : -1
      if (from === -1 || to === -1 || from === to) return
      onMove(from, to)
    },
    [ids, onMove],
  )
  return {
    activeId,
    dndProps: {
      sensors,
      collisionDetection: closestCenter,
      onDragStart,
      onDragCancel,
      onDragEnd,
    },
  }
}
