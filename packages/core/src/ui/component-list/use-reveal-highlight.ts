'use client'

import { type RefObject, useCallback } from 'react'

import type { Autocomplete } from '@base-ui/react/autocomplete'

import type { ComponentListEntry } from './preview-props.js'
import type { Virtualizer } from './virtualized-items.js'

type HighlightHandler = NonNullable<
  Autocomplete.Root.Props<ComponentListEntry>['onItemHighlighted']
>

type HighlightReason = Parameters<HighlightHandler>[1]['reason']

function isFullyVisible(virtualizer: Virtualizer, index: number) {
  const item = virtualizer.getVirtualItems().find((it) => it.index === index)
  if (!item) return false

  const offset = virtualizer.scrollOffset ?? 0
  const viewport = virtualizer.scrollRect?.height ?? 0
  return item.start >= offset && item.end <= offset + viewport
}

function isRevealHighlight(
  reason: HighlightReason,
  index: number,
  count: number,
) {
  if (reason === 'none') return true
  return reason === 'keyboard' && (index === 0 || index === count - 1)
}

/**
 * Row to reveal a newly highlighted item with, or `null` when visible:
 * scrolling a visible item starts the virtualizer's multi-second reconcile loop.
 */
function resolveReveal(
  virtualizer: Virtualizer,
  rowIndexOfItem: readonly number[],
  index: number,
  reason: HighlightReason,
) {
  const count = rowIndexOfItem.length
  const row = rowIndexOfItem[index]
  if (row === undefined || !isRevealHighlight(reason, index, count)) {
    return null
  }
  if (isFullyVisible(virtualizer, row)) return null

  return { row, align: index === count - 1 ? 'start' : 'end' } as const
}

export function useRevealHighlight(
  virtualizerRef: RefObject<Virtualizer | null>,
  rowIndexOfItem: readonly number[],
) {
  return useCallback<HighlightHandler>(
    (item, { reason, index }) => {
      const virtualizer = virtualizerRef.current
      if (!item || !virtualizer) return

      const reveal = resolveReveal(virtualizer, rowIndexOfItem, index, reason)
      if (!reveal) return

      queueMicrotask(() => {
        virtualizer.scrollToIndex(reveal.row, { align: reveal.align })
      })
    },
    [virtualizerRef, rowIndexOfItem],
  )
}
