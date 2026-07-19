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
import { isPlainObject } from './utils.js'

/**
 * A richtext placeholder (`{ type: 'doc' }` with no `content` array) means
 * "leave this fragment unchanged" — the form snapshot emits it for richtext
 * fields it isn't editing. Real ProseMirror JSON (a `content` array present)
 * replaces the fragment's contents in place, preserving the instance so any
 * bound editor keeps its binding.
 */
function tryMergeFragment(existing: Y.XmlFragment, newValue: unknown): boolean {
  if (isRichTextPlaceholder(newValue)) return true
  if (!isProseMirrorJson(newValue)) return false
  existing.delete(0, existing.length)
  if (Array.isArray(newValue.content) && newValue.content.length > 0) {
    populateFragment(existing, newValue)
  }
  return true
}

export function mergeIntoYMap(
  existingMap: Y.Map<unknown>,
  newValue: Record<string, unknown>,
  ctx: ConversionContext,
) {
  for (const key of existingMap.keys()) {
    if (!(key in newValue)) {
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
    const requestedKey =
      isPlainObject(item) && typeof item[ITEM_ID_KEY] === 'string'
        ? (item[ITEM_ID_KEY] as string)
        : null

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

  for (const key of previousKeys) {
    if (!usedKeys.has(key)) items.delete(key)
  }

  const orderUnchanged =
    nextOrder.length === previousOrder.length &&
    nextOrder.every((key, i) => key === previousOrder[i])
  if (orderUnchanged) return

  order.delete(0, order.length)
  order.push(nextOrder)
}

function duplicateEntry(items: Y.Map<unknown>, sourceKey: string): string {
  const key = mintKey()
  items.set(key, cloneYValue(items.get(sourceKey)))
  return key
}
