import type { PointerEvent } from 'react'

/** Claims a press for its handle: no default action, no bubbling, pointer capture. */
export function capturePointer(event: PointerEvent<Element>) {
  event.preventDefault()
  event.stopPropagation()
  try {
    event.currentTarget.setPointerCapture(event.pointerId)
  } catch {}
}
