import type { MouseEvent } from 'react'

/** A primary-button click without modifiers, which a link handles in place instead of opening elsewhere. */
export function isPlainClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}
