import { isEqual } from 'es-toolkit'

import { ITEM_ID_KEY } from '#yjs'

type Item = Record<string, unknown>

const isRecord = (value: unknown): value is Item =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isItemList = (value: unknown): value is Item[] =>
  Array.isArray(value) && value.every((item) => isRecord(item))

const idOf = (item: unknown) =>
  isRecord(item) && typeof item[ITEM_ID_KEY] === 'string'
    ? item[ITEM_ID_KEY]
    : undefined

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
    const id = idOf(item)
    if (id === undefined || baseIds.has(id)) continue
    const mergedIds = new Set(merged.map((entry) => idOf(entry)))
    const anchor = live
      .slice(0, index)
      .map((entry) => idOf(entry))
      .findLast((liveId) => mergedIds.has(liveId))
    const at =
      anchor === undefined
        ? 0
        : merged.findLastIndex((entry) => idOf(entry) === anchor) + 1
    merged.splice(at, 0, item)
  }
  return merged
}

function mergeItemLists(base: Item[], form: Item[], live: Item[]) {
  const baseById = new Map(base.map((item) => [idOf(item), item]))
  const liveById = new Map(live.map((item) => [idOf(item), item]))
  const merged = form.flatMap((item) => {
    const id = idOf(item)
    if (id === undefined || !baseById.has(id)) return [item]
    const current = liveById.get(id)
    if (!current) return []
    return [mergeFormChanges(baseById.get(id), item, current) as Item]
  })
  const baseIds = new Set(base.flatMap((item) => idOf(item) ?? []))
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
  if (isRecord(base) && isRecord(form) && isRecord(live)) {
    return mergeRecords(base, form, live)
  }
  if (isItemList(base) && isItemList(form) && isItemList(live)) {
    return mergeItemLists(base, form, live)
  }
  return form
}
