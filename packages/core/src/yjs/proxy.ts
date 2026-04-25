import type { ReactNode } from 'react'

import { type JSONContent, getSchema } from '@tiptap/core'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'

import { buildExtensions } from '#tiptap/extensions'
import { isProseMirrorJson } from '#tiptap/json.js'

let _pmSchema: ReturnType<typeof getSchema> | null = null
function getPmSchema() {
  return (_pmSchema ??= getSchema(buildExtensions()))
}

const RICH_TEXT_SYMBOL = Symbol('_blocks_richtext')

const PLACEHOLDER_REF_KEY = '_$blocksRef'

export interface RichTextPlaceholder {
  type: 'doc'
  [PLACEHOLDER_REF_KEY]?: string
}

export const RICH_TEXT_PLACEHOLDER: RichTextPlaceholder = {
  type: 'doc',
}

export function isRichTextPlaceholder(
  value: unknown,
): value is RichTextPlaceholder {
  if (value === null || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    obj['type'] === 'doc' &&
    !Array.isArray(obj['content']) &&
    PLACEHOLDER_REF_KEY in obj
  )
}

export function getPlaceholderRef(value: unknown): string | null {
  if (
    value !== null &&
    typeof value === 'object' &&
    PLACEHOLDER_REF_KEY in (value as Record<string, unknown>)
  ) {
    const ref = (value as Record<string, unknown>)[PLACEHOLDER_REF_KEY]
    return typeof ref === 'string' ? ref : null
  }
  return null
}

let fragmentIdCounter = 0
const fragmentToId = new WeakMap<Y.XmlFragment, string>()
export const idToFragment = new Map<string, WeakRef<Y.XmlFragment>>()
const cleanupRegistry = new FinalizationRegistry<string>((id) => {
  const ref = idToFragment.get(id)
  if (ref && !ref.deref()) {
    idToFragment.delete(id)
  }
})

export function getFragmentId(fragment: Y.XmlFragment): string {
  const cached = fragmentToId.get(fragment)
  if (cached && idToFragment.get(cached)?.deref() === fragment) {
    return cached
  }
  const id = `f${fragmentIdCounter++}`
  fragmentToId.set(fragment, id)
  idToFragment.set(id, new WeakRef(fragment))
  cleanupRegistry.register(fragment, id, fragment)
  return id
}

function reassignFragmentIds(
  reassignments: Array<{ fragment: Y.XmlFragment; newId: string }>,
) {
  const beingReassigned = new Set<Y.XmlFragment>()
  for (const { fragment } of reassignments) beingReassigned.add(fragment)

  for (const { newId } of reassignments) {
    const occupant = idToFragment.get(newId)?.deref()
    if (occupant && !beingReassigned.has(occupant)) {
      const freshId = `f${fragmentIdCounter++}`
      fragmentToId.set(occupant, freshId)
      idToFragment.set(freshId, new WeakRef(occupant))
      cleanupRegistry.register(occupant, freshId, occupant)
    }
  }

  for (const { fragment, newId } of reassignments) {
    fragmentToId.set(fragment, newId)
    idToFragment.set(newId, new WeakRef(fragment))
    cleanupRegistry.register(fragment, newId, fragment)
  }
}

function resolveFragmentById(id: string): Y.XmlFragment | null {
  const ref = idToFragment.get(id)
  if (!ref) return null
  const fragment = ref.deref()
  if (!fragment) {
    idToFragment.delete(id)
    return null
  }
  return fragment
}

type FragmentSnapshot = Y.XmlFragment

function cloneFragmentChildren(source: Y.XmlFragment) {
  return source.toArray().map((c) => c.clone()) as (Y.XmlElement | Y.XmlText)[]
}

export class RichText {
  readonly [RICH_TEXT_SYMBOL] = true
  readonly #fragment: Y.XmlFragment
  readonly #renderer: RichTextRenderer | null = null

  constructor(fragment: Y.XmlFragment, renderer?: RichTextRenderer) {
    this.#fragment = fragment
    this.#renderer = renderer ?? null
  }

  get fragment(): Y.XmlFragment {
    return this.#fragment
  }

  toReactNode() {
    if (!this.#renderer) {
      return this.#fragment.toString()
    }
    return this.#renderer(this.#fragment)
  }

  toString() {
    return this.#fragment.toString()
  }

  get isEmpty() {
    return this.#fragment.length === 0
  }

  toJSON() {
    return RICH_TEXT_PLACEHOLDER
  }

  toJSONContent() {
    const node = yXmlFragmentToProseMirrorRootNode(
      this.#fragment,
      getPmSchema(),
    )
    return node.toJSON() as Record<string, unknown>
  }
}

export function isRichText(value: unknown): value is RichText {
  return (
    value !== null && typeof value === 'object' && RICH_TEXT_SYMBOL in value
  )
}

export type RichTextRenderer = (fragment: Y.XmlFragment) => ReactNode

export interface ProxyConfig {
  doc: Y.Doc
  richTextRenderer?: RichTextRenderer
}

const proxyCache = new WeakMap<Y.Map<unknown>, object>()
const arrayProxyCache = new WeakMap<Y.Array<unknown>, unknown[]>()
const richtextCache = new WeakMap<Y.XmlFragment, RichText>()

/** Methods added by the Y.Map proxy */
export interface YMapProxyMethods<T extends Record<string, unknown>> {
  toJSON(): T
}

/** Methods added by the Y.Array proxy */
export interface YArrayProxyMethods<T> {
  toJSON(): T[]
}

/** A proxied Y.Map with additional methods */
export type YMapProxy<T extends Record<string, unknown>> = T &
  YMapProxyMethods<T>

/** A proxied Y.Array with additional methods */
export type YArrayProxy<T> = T[] & YArrayProxyMethods<T>

export function createYMapProxy<T extends Record<string, unknown>>(
  ymap: Y.Map<unknown>,
  config: ProxyConfig,
): YMapProxy<T> {
  const cached = proxyCache.get(ymap)
  if (cached) return cached as YMapProxy<T>

  const proxy = new Proxy({} as YMapProxy<T>, {
    get(_, prop) {
      if (prop === Symbol.toStringTag) {
        return 'YMapProxy'
      }
      if (prop === Symbol.toPrimitive) {
        return () => `[YMapProxy ${JSON.stringify(yMapToJSON(ymap))}]`
      }
      if (prop === 'toJSON') {
        return () => yMapToJSON(ymap)
      }

      if (typeof prop !== 'string') {
        return
      }

      const value = ymap.get(prop)
      return fromYjs(value, config)
    },

    set(_, prop: string, value: unknown) {
      const existingValue = ymap.get(prop)
      if (existingValue instanceof Y.XmlFragment) {
        if (isRichTextPlaceholder(value)) {
          const ref = getPlaceholderRef(value)
          if (ref) {
            const source = resolveFragmentById(ref)
            if (source && source !== existingValue) {
              config.doc.transact(() => {
                existingValue.delete(0, existingValue.length)
                cloneFragmentContent(source, existingValue)
              })
            }
          }
          return true
        }
        if (isRichText(value)) {
          config.doc.transact(() => {
            ymap.set(prop, value.fragment)
          })
        } else if (isProseMirrorJson(value)) {
          config.doc.transact(() => {
            existingValue.delete(0, existingValue.length)
            populateFragment(existingValue, value)
          })
        } else if (!isRichTextPlaceholder(value)) {
          config.doc.transact(() => {
            const ctx: ConversionContext = { pendingFragments: [] }
            ymap.set(prop, toYjs(value, ctx))
            processPendingFragments(ctx)
          })
        }
        return true
      }

      if (existingValue instanceof Y.Array && Array.isArray(value)) {
        config.doc.transact(() => {
          const ctx: ConversionContext = { pendingFragments: [] }
          mergeIntoYArray(existingValue, value, config.doc, ctx)
          processPendingFragments(ctx)
        })
        return true
      }

      if (
        existingValue instanceof Y.Map &&
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        !(value instanceof Y.Map)
      ) {
        config.doc.transact(() => {
          const ctx: ConversionContext = { pendingFragments: [] }
          mergeIntoYMap(
            existingValue,
            value as Record<string, unknown>,
            config.doc,
            ctx,
          )
          processPendingFragments(ctx)
        })
        return true
      }

      config.doc.transact(() => {
        const ctx: ConversionContext = { pendingFragments: [] }

        if (value === undefined) {
          ymap.set(prop, undefined)
          processPendingFragments(ctx)
          return
        }

        const converted = toYjs(value, ctx)
        ymap.set(prop, converted)
        processPendingFragments(ctx)
      })
      return true
    },

    deleteProperty(_, prop: string) {
      config.doc.transact(() => {
        ymap.delete(prop)
      })
      return true
    },

    has(_, prop) {
      if (prop === 'toJSON') {
        return true
      }
      if (typeof prop === 'symbol') {
        return prop === Symbol.toStringTag || prop === Symbol.toPrimitive
      }
      return typeof prop === 'string' ? ymap.has(prop) : false
    },

    ownKeys() {
      return Array.from(ymap.keys())
    },

    getOwnPropertyDescriptor(_, prop: string) {
      if (ymap.has(prop)) {
        return { enumerable: true, configurable: true, writable: true }
      }
    },
  })

  proxyCache.set(ymap, proxy)
  return proxy
}

function createYArrayProxy<T>(
  yarray: Y.Array<unknown>,
  config: ProxyConfig,
): YArrayProxy<T> {
  const cached = arrayProxyCache.get(yarray)
  if (cached) {
    return cached as YArrayProxy<T>
  }

  const proxy = new Proxy([] as unknown as YArrayProxy<T>, {
    get(_, prop) {
      if (prop === Symbol.toStringTag) {
        return 'YArrayProxy'
      }

      if (prop === 'toString' || prop === Symbol.toPrimitive) {
        return () => yarray.toJSON().toString()
      }

      if (prop === 'toJSON') {
        return () => yArrayToJSON(yarray)
      }

      if (prop === 'length') {
        return yarray.length
      }

      if (prop === 'push') {
        return (...items: unknown[]) => {
          config.doc.transact(() => {
            const ctx: ConversionContext = { pendingFragments: [] }
            yarray.push(items.map((i) => toYjs(i, ctx)))
            processPendingFragments(ctx)
          })
          return yarray.length
        }
      }

      if (prop === 'pop') {
        return () => {
          if (yarray.length === 0) return
          const lastIndex = yarray.length - 1
          const value = fromYjs(yarray.get(lastIndex), config)
          config.doc.transact(() => {
            yarray.delete(lastIndex, 1)
          })
          return value
        }
      }

      if (prop === 'shift') {
        return () => {
          if (yarray.length === 0) return
          const value = fromYjs(yarray.get(0), config)
          config.doc.transact(() => {
            yarray.delete(0, 1)
          })
          return value
        }
      }

      if (prop === 'unshift') {
        return (...items: unknown[]) => {
          config.doc.transact(() => {
            const ctx: ConversionContext = { pendingFragments: [] }
            yarray.insert(
              0,
              items.map((i) => toYjs(i, ctx)),
            )
            processPendingFragments(ctx)
          })
          return yarray.length
        }
      }

      if (prop === 'splice') {
        return (start: number, deleteCount?: number, ...items: unknown[]) => {
          const deleted: unknown[] = []
          config.doc.transact(() => {
            const actualDeleteCount = deleteCount ?? yarray.length - start
            for (
              let i = 0;
              i < actualDeleteCount && start + i < yarray.length;
              i++
            ) {
              deleted.push(fromYjs(yarray.get(start + i), config))
            }
            yarray.delete(start, actualDeleteCount)
            if (items.length > 0) {
              const ctx: ConversionContext = { pendingFragments: [] }
              yarray.insert(
                start,
                items.map((i) => toYjs(i, ctx)),
              )
              processPendingFragments(ctx)
            }
          })
          return deleted
        }
      }

      if (prop === Symbol.iterator) {
        return function* () {
          for (const item of yarray.toArray()) {
            yield fromYjs(item, config)
          }
        }
      }

      if (prop === 'map') {
        return <U>(fn: (item: T, index: number, array: T[]) => U): U[] =>
          yarray
            .toArray()
            .map((item, i) => fn(fromYjs(item, config) as T, i, proxy))
      }

      if (prop === 'filter') {
        return (fn: (item: T, index: number, array: T[]) => boolean): T[] =>
          yarray.toArray().reduce<T[]>((result, item, i) => {
            const wrapped = fromYjs(item, config) as T
            if (fn(wrapped, i, proxy)) result.push(wrapped)
            return result
          }, [])
      }

      if (prop === 'find') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): T | undefined => {
          const items = yarray.toArray()
          for (let i = 0; i < items.length; i++) {
            const item = fromYjs(items[i], config) as T
            if (fn(item, i, proxy)) return item
          }
          return undefined
        }
      }

      if (prop === 'findIndex') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): number => {
          const items = yarray.toArray()
          for (let i = 0; i < items.length; i++) {
            const item = fromYjs(items[i], config) as T
            if (fn(item, i, proxy)) return i
          }
          return -1
        }
      }

      if (prop === 'indexOf') {
        return (searchElement: T, fromIndex = 0): number => {
          const items = yarray.toArray()
          const startIndex =
            fromIndex < 0 ? Math.max(0, items.length + fromIndex) : fromIndex
          for (let i = startIndex; i < items.length; i++) {
            const item = fromYjs(items[i], config) as T
            if (item === searchElement) return i
          }
          return -1
        }
      }

      if (prop === 'forEach') {
        return (fn: (item: T, index: number, array: T[]) => void): void => {
          yarray
            .toArray()
            .forEach((item, i) => fn(fromYjs(item, config) as T, i, proxy))
        }
      }

      if (prop === 'some') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): boolean => {
          const items = yarray.toArray()
          for (let i = 0; i < items.length; i++) {
            if (fn(fromYjs(items[i], config) as T, i, proxy)) return true
          }
          return false
        }
      }

      if (prop === 'every') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): boolean => {
          const items = yarray.toArray()
          for (let i = 0; i < items.length; i++) {
            if (!fn(fromYjs(items[i], config) as T, i, proxy)) return false
          }
          return true
        }
      }

      const index = Number(prop)
      if (!Number.isNaN(index) && Number.isInteger(index) && index >= 0) {
        return fromYjs(yarray.get(index), config)
      }
    },

    set(_, prop, value) {
      const index = Number(prop)
      if (!Number.isNaN(index) && Number.isInteger(index) && index >= 0) {
        config.doc.transact(() => {
          const ctx: ConversionContext = { pendingFragments: [] }
          if (index < yarray.length) {
            const existingItem = yarray.get(index)

            if (
              existingItem instanceof Y.Map &&
              value !== null &&
              typeof value === 'object' &&
              !Array.isArray(value) &&
              !(value instanceof Y.Map)
            ) {
              mergeIntoYMap(
                existingItem,
                value as Record<string, unknown>,
                config.doc,
                ctx,
              )
            } else {
              yarray.delete(index, 1)
              yarray.insert(index, [toYjs(value, ctx)])
            }
          } else {
            const gap = index - yarray.length
            if (gap > 0) {
              const fillers = Array.from({ length: gap }).fill(null)
              yarray.push(fillers)
            }
            yarray.push([toYjs(value, ctx)])
          }
          processPendingFragments(ctx)
        })
        return true
      }
      if (prop === 'length') {
        const newLength = Number(value)
        if (!Number.isNaN(newLength) && newLength >= 0) {
          config.doc.transact(() => {
            if (newLength < yarray.length) {
              yarray.delete(newLength, yarray.length - newLength)
            }
          })
          return true
        }
      }
      return false
    },

    has(_, prop) {
      if (prop === 'length') {
        return true
      }
      if (typeof prop === 'symbol') {
        return prop === Symbol.iterator || prop === Symbol.toStringTag
      }
      const index = Number(prop)
      if (!Number.isNaN(index) && Number.isInteger(index) && index >= 0) {
        return index < yarray.length
      }
      return prop in Array.prototype || prop === 'toJSON'
    },

    ownKeys() {
      const keys: (string | symbol)[] = []
      for (let i = 0; i < yarray.length; i++) {
        keys.push(String(i))
      }
      keys.push('length')
      return keys
    },

    getOwnPropertyDescriptor(_, prop) {
      if (prop === 'length') {
        return {
          value: yarray.length,
          writable: true,
          enumerable: false,
          configurable: false,
        }
      }
      const index = Number(prop)
      if (
        !Number.isNaN(index) &&
        Number.isInteger(index) &&
        index >= 0 &&
        index < yarray.length
      ) {
        return {
          value: fromYjs(yarray.get(index), config),
          writable: true,
          enumerable: true,
          configurable: true,
        }
      }
    },
  })

  arrayProxyCache.set(yarray, proxy)
  return proxy
}

function yMapToJSON(ymap: Y.Map<unknown>) {
  const result: Record<string, unknown> = {}
  for (const [key, value] of ymap.entries()) {
    result[key] = yValueToJSON(value)
  }
  return result
}

function yArrayToJSON(yarray: Y.Array<unknown>): unknown[] {
  return yarray.toArray().map((v) => yValueToJSON(v))
}

function yValueToJSON(value: unknown) {
  if (value instanceof Y.XmlFragment) {
    const id = getFragmentId(value)
    return {
      type: 'doc',
      [PLACEHOLDER_REF_KEY]: id,
    } satisfies RichTextPlaceholder
  }
  if (value instanceof Y.Map) {
    return yMapToJSON(value)
  }
  if (value instanceof Y.Array) {
    return yArrayToJSON(value)
  }
  return value
}

function mergeIntoYMap(
  existingMap: Y.Map<unknown>,
  newValue: Record<string, unknown>,
  doc: Y.Doc,
  ctx?: ConversionContext,
  snapshots?: Map<string, FragmentSnapshot>,
) {
  for (const key of existingMap.keys()) {
    if (!(key in newValue)) {
      existingMap.delete(key)
    }
  }

  for (const [key, val] of Object.entries(newValue)) {
    const existingVal = existingMap.get(key)

    if (existingVal instanceof Y.XmlFragment) {
      if (isRichTextPlaceholder(val)) {
        const ref = getPlaceholderRef(val)
        if (ref) {
          const source = resolveFragmentById(ref)
          if (source && source !== existingVal && snapshots) {
            const snapshot = snapshots.get(ref)
            if (snapshot) {
              existingVal.delete(0, existingVal.length)
              existingVal.insert(0, cloneFragmentChildren(snapshot))
              if (ctx) {
                ctx.pendingIdReassignments ??= []
                ctx.pendingIdReassignments.push({
                  fragment: existingVal,
                  newId: ref,
                })
              }
            }
          }
        }
        continue
      }
      if (isProseMirrorJson(val)) {
        existingVal.delete(0, existingVal.length)
        populateFragment(existingVal, val)
        continue
      }
    }

    if (
      existingVal instanceof Y.Map &&
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      mergeIntoYMap(
        existingVal,
        val as Record<string, unknown>,
        doc,
        ctx,
        snapshots,
      )
      continue
    }

    if (existingVal instanceof Y.Array && Array.isArray(val)) {
      mergeIntoYArray(existingVal, val, doc, ctx, snapshots)
      continue
    }

    existingMap.set(key, toYjs(val, ctx, snapshots))
  }
}

function mergeIntoYArray(
  existingArray: Y.Array<unknown>,
  newValue: unknown[],
  doc: Y.Doc,
  ctx?: ConversionContext,
  parentSnapshots?: Map<string, FragmentSnapshot>,
) {
  const snapshots = collectRelocatedSnapshots(existingArray, newValue)

  if (parentSnapshots) {
    for (const [k, v] of parentSnapshots) {
      snapshots.set(k, v)
    }
  }

  const existingLength = existingArray.length
  const newLength = newValue.length

  for (let i = 0; i < Math.min(existingLength, newLength); i++) {
    const existingItem = existingArray.get(i)
    const newItem = newValue[i]

    if (
      existingItem instanceof Y.Map &&
      newItem !== null &&
      typeof newItem === 'object' &&
      !Array.isArray(newItem)
    ) {
      mergeIntoYMap(
        existingItem,
        newItem as Record<string, unknown>,
        doc,
        ctx,
        snapshots,
      )
    } else if (existingItem instanceof Y.Array && Array.isArray(newItem)) {
      mergeIntoYArray(existingItem, newItem, doc, ctx, snapshots)
    } else if (
      existingItem instanceof Y.XmlFragment &&
      isRichTextPlaceholder(newItem)
    ) {
      const ref = getPlaceholderRef(newItem)
      if (ref) {
        const source = resolveFragmentById(ref)
        if (source && source !== existingItem && snapshots) {
          const snapshot = snapshots.get(ref)
          if (snapshot) {
            existingItem.delete(0, existingItem.length)
            existingItem.insert(0, cloneFragmentChildren(snapshot))
            if (ctx) {
              ctx.pendingIdReassignments ??= []
              ctx.pendingIdReassignments.push({
                fragment: existingItem,
                newId: ref,
              })
            }
          }
        }
      }
    } else {
      existingArray.delete(i, 1)
      existingArray.insert(i, [toYjs(newItem, ctx, snapshots)])
    }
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

function collectRelocatedSnapshots(
  existingArray: Y.Array<unknown>,
  newValue: unknown[],
): Map<string, FragmentSnapshot> {
  const snapshots = new Map<string, FragmentSnapshot>()
  const minLen = Math.min(existingArray.length, newValue.length)

  const needsSnapshot = new Set<string>()
  const newRefIds = new Set<string>()
  const existingIds = new Set<string>()
  let hasAnyRefs = false
  for (let i = 0; i < newValue.length; i++) {
    newRefIds.clear()
    collectPlaceholderRefs(newValue[i], newRefIds)
    if (newRefIds.size === 0) continue

    hasAnyRefs = true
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

  if (!hasAnyRefs || needsSnapshot.size === 0) return snapshots

  let tempDoc: Y.Doc | null = null
  for (const ref of needsSnapshot) {
    const fragment = resolveFragmentById(ref)
    if (fragment) {
      tempDoc ??= new Y.Doc()
      const snapshot = tempDoc.getXmlFragment(ref)
      snapshot.insert(0, cloneFragmentChildren(fragment))
      snapshots.set(ref, snapshot)
    }
  }

  return snapshots
}

function collectFragmentIdsFromYjs(value: unknown, ids: Set<string>) {
  if (value instanceof Y.XmlFragment) {
    ids.add(getFragmentId(value))
  } else if (value instanceof Y.Map) {
    for (const v of value.values()) {
      collectFragmentIdsFromYjs(v, ids)
    }
  } else if (value instanceof Y.Array) {
    for (let i = 0; i < value.length; i++) {
      collectFragmentIdsFromYjs(value.get(i), ids)
    }
  }
}

function collectPlaceholderRefs(value: unknown, refs: Set<string>) {
  if (value === null || typeof value !== 'object') return
  const ref = getPlaceholderRef(value)
  if (ref !== null) {
    refs.add(ref)
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) collectPlaceholderRefs(item, refs)
  } else {
    for (const val of Object.values(value)) collectPlaceholderRefs(val, refs)
  }
}

export interface ConversionContext {
  pendingFragments: Array<{
    fragment: Y.XmlFragment
    json: JSONContent
  }>
  pendingFragmentClones?: Array<{
    fragment: Y.XmlFragment
    snapshot: FragmentSnapshot
  }>
  pendingIdReassignments?: Array<{
    fragment: Y.XmlFragment
    newId: string
  }>
}

function cloneFragmentContent(source: Y.XmlFragment, target: Y.XmlFragment) {
  target.insert(0, cloneFragmentChildren(source))
}

function populateFragment(fragment: Y.XmlFragment, json: JSONContent) {
  const docJson = json.type === 'doc' ? json : { type: 'doc', content: [json] }
  prosemirrorJSONToYXmlFragment(getPmSchema(), docJson, fragment)
}

export function processPendingFragments(ctx: ConversionContext) {
  for (const { fragment, json } of ctx.pendingFragments) {
    populateFragment(fragment, json)
  }
  ctx.pendingFragments.length = 0
  if (ctx.pendingFragmentClones) {
    for (const { fragment, snapshot } of ctx.pendingFragmentClones) {
      fragment.insert(0, cloneFragmentChildren(snapshot))
    }
    ctx.pendingFragmentClones.length = 0
  }
  if (ctx.pendingIdReassignments?.length) {
    reassignFragmentIds(ctx.pendingIdReassignments)
    ctx.pendingIdReassignments.length = 0
  }
}

export function toYjs(
  value: unknown,
  ctx?: ConversionContext,
  snapshots?: Map<string, FragmentSnapshot>,
): unknown {
  if (value === null || value === undefined) return null
  if (typeof value !== 'object') return value

  if (isRichText(value)) return value.fragment

  if (
    value instanceof Y.XmlFragment ||
    value instanceof Y.Map ||
    value instanceof Y.Array
  ) {
    return value
  }

  if (isRichTextPlaceholder(value)) {
    if (snapshots) {
      const ref = getPlaceholderRef(value)
      if (ref) {
        const snapshot = snapshots.get(ref)
        if (snapshot) {
          const fragment = new Y.XmlFragment()
          if (ctx) {
            const clones = (ctx.pendingFragmentClones ??= [])
            clones.push({ fragment, snapshot })
          }
          return fragment
        }
      }
    }
    return null
  }

  if (isProseMirrorJson(value)) {
    const fragment = new Y.XmlFragment()
    if (ctx) {
      ctx.pendingFragments.push({ fragment, json: value })
    }
    return fragment
  }

  if (Array.isArray(value)) {
    const converted = value.map((v) => toYjs(v, ctx, snapshots))
    return Y.Array.from(converted as Y.ContentType[])
  }

  const entries: [string, unknown][] = []
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    entries.push([k, toYjs(v, ctx, snapshots)])
  }
  return new Y.Map(entries)
}

function fromYjs(value: unknown, config: ProxyConfig): unknown {
  if (value instanceof Y.XmlFragment) {
    let rt = richtextCache.get(value)
    if (!rt) {
      rt = new RichText(value, config.richTextRenderer)
      richtextCache.set(value, rt)
    }
    return rt
  }

  if (value instanceof Y.Map) {
    return createYMapProxy(value, config)
  }

  if (value instanceof Y.Array) {
    return createYArrayProxy(value, config)
  }

  return value
}

export function serializeWithFragments(value: unknown): unknown {
  if (isRichText(value)) {
    return value.toJSONContent()
  }
  if (Array.isArray(value)) {
    return value.map((v) => serializeWithFragments(v))
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      result[key] = serializeWithFragments(val)
    }
    return result
  }
  return value
}
