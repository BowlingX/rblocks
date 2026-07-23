import type { ReactNode } from 'react'

import type { SlotsRecord } from '#schema'

export const SLOT_COUNTS_KEY = '$counts'

export function writeSlotCounts(
  slots: Record<string, ReactNode>,
  counts: Record<string, number>,
) {
  slots[SLOT_COUNTS_KEY] = counts as unknown as ReactNode
}

export function readSlotCounts(slots: SlotsRecord) {
  const counts = (slots as Record<string, unknown>)[SLOT_COUNTS_KEY]
  return typeof counts === 'object' && counts !== null
    ? (counts as Record<string, unknown>)
    : undefined
}
