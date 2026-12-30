import type { PointerEvent } from 'react'

/** Sends the rest of a press to its handle, wherever the pointer goes. */
export function holdPointer(event: PointerEvent<Element>) {
  try {
    event.currentTarget.setPointerCapture(event.pointerId)
  } catch {}
}

/** Claims a press for its handle: no default action, no bubbling, pointer capture. */
export function capturePointer(event: PointerEvent<Element>) {
  event.preventDefault()
  event.stopPropagation()
  holdPointer(event)
}
