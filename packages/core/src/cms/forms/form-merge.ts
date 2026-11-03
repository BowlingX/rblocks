import { isEqual, isPlainObject } from 'es-toolkit'

import { itemIdOf } from '#yjs'

type Item = Record<string, unknown>

const isItemList = (value: unknown): value is Item[] =>
  Array.isArray(value) && value.every((item) => isPlainObject(item))

function mergeRecords(base: Item, form: Item, live: Item) {
  const keys = new Set([...Object.keys(live), ...Object.keys(form)])
  return Object.fromEntries(
    [...keys].flatMap((key) => {
      const value = mergeFormChanges(base[key], form[key], live[key])
      return value === undefined ? [] : [[key, value]]
    }),
  )
}

/** A collaborator's new item lands after the nearest live item still in the list. */
function insertLiveAdditions(
  merged: Item[],
  live: Item[],
  baseIds: Set<string>,
) {
  for (const [index, item] of live.entries()) {
    const id = itemIdOf(item)
    if (id === undefined || baseIds.has(id)) continue
    const mergedIds = new Set(merged.map((entry) => itemIdOf(entry)))
    const anchor = live
      .slice(0, index)
      .map((entry) => itemIdOf(entry))
      .findLast((liveId) => mergedIds.has(liveId))
    const at =
      anchor === undefined
        ? 0
        : merged.findLastIndex((entry) => itemIdOf(entry) === anchor) + 1
    merged.splice(at, 0, item)
  }
  return merged
}

function mergeItemLists(base: Item[], form: Item[], live: Item[]) {
  const baseById = new Map(base.map((item) => [itemIdOf(item), item]))
  const liveById = new Map(live.map((item) => [itemIdOf(item), item]))
  const merged = form.flatMap((item) => {
    const id = itemIdOf(item)
    if (id === undefined || !baseById.has(id)) return [item]
    const current = liveById.get(id)
    if (!current) return []
    return [mergeFormChanges(baseById.get(id), item, current) as Item]
  })
  const baseIds = new Set(base.flatMap((item) => itemIdOf(item) ?? []))
  return insertLiveAdditions(merged, live, baseIds)
}

/**
 * Applies what the form changed since `base` over the `live` value, so edits made elsewhere in
 * the meantime survive. List items match by their id; the form wins where both changed one value.
 */
export function mergeFormChanges(
  base: unknown,
  form: unknown,
  live: unknown,
): unknown {
  if (isEqual(base, form)) return live
  if (isEqual(base, live)) return form
  if (isPlainObject(base) && isPlainObject(form) && isPlainObject(live)) {
    return mergeRecords(base, form, live)
  }
  if (isItemList(base) && isItemList(form) && isItemList(live)) {
    return mergeItemLists(base, form, live)
  }
  return form
}
