import type { Modifier } from '@dnd-kit/core'

import { clamp } from '#ui/canvas/geometry.js'

/** Keeps a dragged row within its list, so dragging past either end cannot grow a scrolling container. */
export const restrictToList: Modifier = ({ transform, activatorEvent }) => {
  const row = (activatorEvent?.target as Element | null)?.closest(
    '[data-index]',
  )
  const list = row?.parentElement
  if (!row || !list) return transform
  const rowRect = row.getBoundingClientRect()
  const listRect = list.getBoundingClientRect()
  return {
    ...transform,
    x: 0,
    y: clamp(
      transform.y,
      listRect.top - rowRect.top,
      listRect.bottom - rowRect.bottom,
    ),
  }
}
