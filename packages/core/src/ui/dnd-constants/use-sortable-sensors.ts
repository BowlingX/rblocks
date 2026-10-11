'use client'

import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'

const POINTER_SENSOR_OPTIONS = { activationConstraint: { distance: 8 } }

const KEYBOARD_SENSOR_OPTIONS = {
  coordinateGetter: sortableKeyboardCoordinates,
}

/** Pointer and keyboard sensors of a sortable list: a drag starts after 8px, the keyboard moves between items. */
export function useSortableSensors() {
  return useSensors(
    useSensor(PointerSensor, POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, KEYBOARD_SENSOR_OPTIONS),
  )
}
