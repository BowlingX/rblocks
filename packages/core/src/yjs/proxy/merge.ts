import * as Y from 'yjs'

import { isProseMirrorJson } from '#tiptap/json.js'

import type { ConversionContext } from './types.js'

import {
  collectPlaceholderRefs,
  populateFragment,
  toYjs,
} from './conversion.js'
import {
  type FragmentSnapshot,
  cloneFragmentChildren,
  getFragmentId,
  resolveFragmentById,
} from './fragment-registry.js'
import { getPlaceholderRef, isRichTextPlaceholder } from './richtext.js'
import { isPlainObject } from './utils.js'

type Snapshots = Map<string, FragmentSnapshot>

interface MergeContext {
  doc: Y.Doc
  ctx?: ConversionContext
  snapshots: Snapshots
}

export function mergeIntoYMap(
  existingMap: Y.Map<unknown>,
  newValue: Record<string, unknown>,
  doc: Y.Doc,
  ctx?: ConversionContext,
  snapshots?: Snapshots,
) {
  for (const key of existingMap.keys()) {
    if (!(key in newValue)) {
      existingMap.delete(key)
    }
  }

  const merge: MergeContext = { doc, ctx, snapshots: snapshots ?? new Map() }
  for (const [key, val] of Object.entries(newValue)) {
    mergeKey(existingMap, key, val, merge)
  }
}

function mergeKey(
  existingMap: Y.Map<unknown>,
  key: string,
  val: unknown,
  merge: MergeContext,
) {
  const existingVal = existingMap.get(key)

  if (
    existingVal instanceof Y.XmlFragment &&
    tryMergeFragment(existingVal, val, merge)
  ) {
    return
  }

  if (existingVal instanceof Y.Map && isPlainObject(val)) {
    mergeIntoYMap(existingVal, val, merge.doc, merge.ctx, merge.snapshots)
    return
  }

  if (existingVal instanceof Y.Array && Array.isArray(val)) {
    mergeIntoYArray(existingVal, val, merge.doc, merge.ctx, merge.snapshots)
    return
  }

  existingMap.set(key, toYjs(val, merge.ctx, merge.snapshots))
}

export function mergeIntoYArray(
  existingArray: Y.Array<unknown>,
  newValue: unknown[],
  doc: Y.Doc,
  ctx?: ConversionContext,
  parentSnapshots?: Snapshots,
) {
  const snapshots = collectRelocatedSnapshots(existingArray, newValue)
  if (parentSnapshots) {
    for (const [k, v] of parentSnapshots) snapshots.set(k, v)
  }

  const existingLength = existingArray.length
  const newLength = newValue.length
  const minLength = Math.min(existingLength, newLength)
  const merge: MergeContext = { doc, ctx, snapshots }

  for (let i = 0; i < minLength; i++) {
    mergeIndex(existingArray, i, newValue[i], merge)
  }

  if (existingLength > newLength) {
    existingArray.delete(newLength, existingLength - newLength)
  }

  if (newLength > existingLength) {
    const newItems = newValue
      .slice(existingLength)
      .map((item) => toYjs(item, ctx, snapshots))
    existingArray.push(newItems as Y.ContentType[])
  }
}

function mergeIndex(
  existingArray: Y.Array<unknown>,
  index: number,
  newItem: unknown,
  merge: MergeContext,
) {
  const existingItem = existingArray.get(index)

  if (existingItem instanceof Y.Map && isPlainObject(newItem)) {
    mergeIntoYMap(existingItem, newItem, merge.doc, merge.ctx, merge.snapshots)
    return
  }

  if (existingItem instanceof Y.Array && Array.isArray(newItem)) {
    mergeIntoYArray(
      existingItem,
      newItem,
      merge.doc,
      merge.ctx,
      merge.snapshots,
    )
    return
  }

  if (
    existingItem instanceof Y.XmlFragment &&
    tryMergeFragment(existingItem, newItem, merge)
  ) {
    return
  }

  existingArray.delete(index, 1)
  existingArray.insert(index, [toYjs(newItem, merge.ctx, merge.snapshots)])
}

/**
 * Attempts to merge `newValue` into the existing XmlFragment in place.
 * Returns true if handled (placeholder rehydration or PM-JSON repopulation),
 * false if the caller should fall through to its default behavior.
 */
function tryMergeFragment(
  existing: Y.XmlFragment,
  newValue: unknown,
  merge: MergeContext,
): boolean {
  if (isRichTextPlaceholder(newValue)) {
    rehydrateFromPlaceholder(existing, newValue, merge)
    return true
  }
  if (isProseMirrorJson(newValue)) {
    existing.delete(0, existing.length)
    populateFragment(existing, newValue)
    return true
  }
  return false
}

function rehydrateFromPlaceholder(
  existing: Y.XmlFragment,
  placeholder: unknown,
  merge: MergeContext,
) {
  const ref = getPlaceholderRef(placeholder)
  if (!ref) return
  const source = resolveFragmentById(ref)
  if (!source || source === existing) return
  const snapshot = merge.snapshots.get(ref)
  if (!snapshot) return

  existing.delete(0, existing.length)
  existing.insert(0, cloneFragmentChildren(snapshot))
  if (merge.ctx) {
    merge.ctx.pendingIdReassignments ??= []
    merge.ctx.pendingIdReassignments.push({ fragment: existing, newId: ref })
  }
}

function collectRelocatedSnapshots(
  existingArray: Y.Array<unknown>,
  newValue: unknown[],
): Snapshots {
  const needsSnapshot = collectRefsNeedingSnapshot(existingArray, newValue)
  const snapshots: Snapshots = new Map()
  if (needsSnapshot.size === 0) return snapshots

  let tempDoc: Y.Doc | null = null
  for (const ref of needsSnapshot) {
    const fragment = resolveFragmentById(ref)
    if (!fragment) continue
    tempDoc ??= new Y.Doc()
    const snapshot = tempDoc.getXmlFragment(ref)
    snapshot.insert(0, cloneFragmentChildren(fragment))
    snapshots.set(ref, snapshot)
  }
  return snapshots
}

function collectRefsNeedingSnapshot(
  existingArray: Y.Array<unknown>,
  newValue: unknown[],
): Set<string> {
  const needsSnapshot = new Set<string>()
  const minLen = Math.min(existingArray.length, newValue.length)
  const newRefIds = new Set<string>()
  const existingIds = new Set<string>()

  for (let i = 0; i < newValue.length; i++) {
    newRefIds.clear()
    collectPlaceholderRefs(newValue[i], newRefIds)
    if (newRefIds.size === 0) continue

    if (i < minLen) {
      existingIds.clear()
      collectFragmentIdsFromYjs(existingArray.get(i), existingIds)
      for (const ref of newRefIds) {
        if (!existingIds.has(ref)) needsSnapshot.add(ref)
      }
    } else {
      for (const ref of newRefIds) needsSnapshot.add(ref)
    }
  }
  return needsSnapshot
}

function collectFragmentIdsFromYjs(value: unknown, ids: Set<string>) {
  if (value instanceof Y.XmlFragment) {
    ids.add(getFragmentId(value))
    return
  }
  if (value instanceof Y.Map) {
    for (const v of value.values()) collectFragmentIdsFromYjs(v, ids)
    return
  }
  if (value instanceof Y.Array) {
    for (let i = 0; i < value.length; i++) {
      collectFragmentIdsFromYjs(value.get(i), ids)
    }
  }
}
