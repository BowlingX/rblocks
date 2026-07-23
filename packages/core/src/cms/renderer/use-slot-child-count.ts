'use client'

import { isValidElement, use, useCallback, useSyncExternalStore } from 'react'

import type { SlotsRecord } from '#schema'

import { RendererContext } from './context.js'
import { readSlotCounts } from './slot-counts.js'

function readSlotElementProps(slot: unknown) {
  if (!isValidElement(slot)) return
  return slot.props as { slotId?: unknown; 'data-slot-count'?: unknown }
}

function readStaticCount(slots: SlotsRecord, name: string) {
  const count = readSlotCounts(slots)?.[name]
  if (typeof count === 'number') return count
  const elementCount = readSlotElementProps(slots[name])?.['data-slot-count']
  return typeof elementCount === 'number' ? elementCount : undefined
}

/**
 * Returns the number of direct child nodes of a slot, given the `slots` prop
 * and a slot name. A symbol reference counts as one child.
 */
export function useSlotChildCount<T extends SlotsRecord>(
  slots: T | null | undefined,
  name: keyof T & string,
): number {
  const props = readSlotElementProps(slots?.[name])
  const slotId = typeof props?.slotId === 'string' ? props.slotId : undefined
  const doc = use(RendererContext)?.doc

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!doc || !slotId) return () => {}
      doc.tree.observeChildren(slotId, callback)
      return () => doc.tree.unobserveChildren(slotId, callback)
    },
    [doc, slotId],
  )

  const getCount = useCallback(() => {
    if (doc && slotId) return doc.getChildren(slotId).length
    return slots ? (readStaticCount(slots, name) ?? 0) : 0
  }, [doc, slotId, slots, name])

  return useSyncExternalStore(subscribe, getCount, getCount)
}
