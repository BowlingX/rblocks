import type { MouseEvent } from 'react'

/** `mousedown` handler that keeps focus where it is, e.g. in a combobox input or editor. */
export function keepFocus(event: MouseEvent) {
  event.preventDefault()
}
