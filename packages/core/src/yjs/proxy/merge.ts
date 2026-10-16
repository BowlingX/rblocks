import * as Y from 'yjs'

import { isProseMirrorJson } from '#tiptap/json.js'

import { cloneYValue } from './clone.js'
import { populateFragment, toListItem, toYjs } from './conversion.js'
import {
  isListContainer,
  listItems,
  listKeys,
  listOrder,
  mintKey,
} from './list.js'
import { isRichTextPlaceholder } from './richtext.js'
import { ITEM_ID_KEY, type ConversionContext } from './types.js'
import { isPlainObject, itemIdOf } from './utils.js'

/**
 * A richtext placeholder (`{ type: 'doc' }` with no `content` array) means
 * "leave this fragment unchanged" — the form snapshot emits it for richtext
 * fields it isn't editing. Real ProseMirror JSON (a `content` array present)
 * is diffed into the fragment in place: untouched nodes keep their Yjs
 * identity, so concurrent edits elsewhere in the field survive and any bound
 * editor keeps its binding.
 */
function tryMergeFragment(existing: Y.XmlFragment, newValue: unknown) {
  if (isRichTextPlaceholder(newValue)) return true
  if (!isProseMirrorJson(newValue)) return false
  populateFragment(existing, newValue)
  return true
}

export function mergeIntoYMap(
  existingMap: Y.Map<unknown>,
  newValue: Record<string, unknown>,
  ctx: ConversionContext,
) {
  for (const key of existingMap.keys()) {
    if (!Object.hasOwn(newValue, key)) {
      existingMap.delete(key)
    }
  }
  for (const [key, val] of Object.entries(newValue)) {
    if (key === ITEM_ID_KEY) continue
    mergeEntryAtKey(existingMap, key, val, ctx)
  }
}

export function mergeEntryAtKey(
  map: Y.Map<unknown>,
  key: string,
  newValue: unknown,
  ctx: ConversionContext,
) {
  const existing = map.get(key)
  if (
    existing instanceof Y.XmlFragment &&
    tryMergeFragment(existing, newValue)
  ) {
    return
  }
  if (isListContainer(existing) && Array.isArray(newValue)) {
    mergeIntoList(existing, newValue, ctx)
    return
  }
  if (existing instanceof Y.Map && isPlainObject(newValue)) {
    mergeIntoYMap(existing, newValue, ctx)
    return
  }
  if (
    map.has(key) &&
    existing === newValue &&
    (existing === null || typeof existing !== 'object')
  ) {
    return
  }
  map.set(key, toYjs(newValue, ctx))
}

export function mergeIntoList(
  container: Y.Map<unknown>,
  newValue: unknown[],
  ctx: ConversionContext,
) {
  const items = listItems(container)
  const order = listOrder(container)
  const previousOrder = listKeys(container)
  const previousKeys = new Set(previousOrder)
  const usedKeys = new Set<string>()
  const nextOrder: string[] = []

  for (const item of newValue) {
    const requestedKey = itemIdOf(item)
    if (requestedKey && previousKeys.has(requestedKey)) {
      const key = usedKeys.has(requestedKey)
        ? duplicateEntry(items, requestedKey)
        : requestedKey
      mergeEntryAtKey(items, key, item, ctx)
      usedKeys.add(key)
      nextOrder.push(key)
      continue
    }

    const key = mintKey()
    items.set(key, toListItem(item, ctx))
    usedKeys.add(key)
    nextOrder.push(key)
  }

  for (const key of previousKeys.difference(usedKeys)) items.delete(key)

  const orderUnchanged =
    nextOrder.length === previousOrder.length &&
    nextOrder.every((key, i) => key === previousOrder[i])
  if (orderUnchanged) return

  syncOrder(order, nextOrder)
}

function firstWanted(current: readonly string[], wanted: ReadonlySet<string>) {
  const seen = new Set<string>()
  return current.map((key) => {
    const keep = wanted.has(key) && !seen.has(key)
    seen.add(key)
    return keep
  })
}

function longestIncreasingRun(values: readonly number[]) {
  const tails: number[] = []
  const previous: number[] = []
  for (const [index, value] of values.entries()) {
    let low = 0
    let high = tails.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (values[tails[middle]!]! < value) low = middle + 1
      else high = middle
    }
    previous[index] = low > 0 ? tails[low - 1]! : -1
    tails[low] = index
  }
  const run = new Set<number>()
  for (let index = tails.at(-1) ?? -1; index >= 0; index = previous[index]!) {
    run.add(index)
  }
  return run
}

function deleteMarked(order: Y.Array<string>, marked: readonly boolean[]) {
  for (let index = marked.length - 1; index >= 0; index--) {
    if (marked[index]) order.delete(index, 1)
  }
}

/** Rewrites `order` into `next` touching only removed, moved and new keys, so a concurrent edit of other items merges instead of doubling the list. */
function syncOrder(order: Y.Array<string>, next: readonly string[]) {
  const current = order.toArray()
  const keep = firstWanted(current, new Set(next))
  deleteMarked(
    order,
    keep.map((kept) => !kept),
  )
  const position = new Map(next.map((key, index) => [key, index]))
  const kept = current.filter((_, index) => keep[index])
  const stay = longestIncreasingRun(kept.map((key) => position.get(key)!))
  deleteMarked(
    order,
    kept.map((_, index) => !stay.has(index)),
  )
  for (const [index, key] of next.entries()) {
    if (order.get(index) !== key) order.insert(index, [key])
  }
}

function duplicateEntry(items: Y.Map<unknown>, sourceKey: string) {
  const key = mintKey()
  items.set(key, cloneYValue(items.get(sourceKey)))
  return key
}
