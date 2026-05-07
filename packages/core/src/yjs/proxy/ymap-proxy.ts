import * as Y from 'yjs'

import { isProseMirrorJson } from '#tiptap/json.js'

import type {
  ConversionContext,
  MaterializeContext,
  YMapProxy,
} from './types.js'

import {
  cloneFragmentContent,
  populateFragment,
  processPendingFragments,
  snapshotPlaceholderRefs,
  toYjs,
} from './conversion.js'
import { resolveFragmentById } from './fragment-registry.js'
import { yMapToJSON } from './json.js'
import { mergeIntoYArray, mergeIntoYMap } from './merge.js'
import {
  getPlaceholderRef,
  isRichText,
  isRichTextPlaceholder,
} from './richtext.js'
import { ITEM_ID_KEY } from './types.js'
import { registerProxyTarget } from './unwrap.js'
import { isPlainObject } from './utils.js'

const proxyCache = new WeakMap<Y.Map<unknown>, object>()

/**
 * The synthetic `__id` is only meaningful for `Y.Map`s that live inside a
 * `Y.Array` — that's the case where consumers want a stable React key. For
 * the document root, or for `Y.Map`s nested under another `Y.Map` key, we
 * return `undefined` so the property doesn't pollute non-array shapes.
 */
function getItemId(ymap: Y.Map<unknown>): string | undefined {
  const item = ymap._item
  if (!item || !(item.parent instanceof Y.Array)) return
  return `${item.id.client}:${item.id.clock}`
}

export function createYMap<T extends Record<string, unknown>>(
  ymap: Y.Map<unknown>,
  config: MaterializeContext,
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
      if (prop === ITEM_ID_KEY) {
        return getItemId(ymap)
      }

      if (typeof prop !== 'string') {
        return
      }

      const value = ymap.get(prop)
      return config.materialize(value)
    },

    set(_, prop: string, value: unknown) {
      // `__id` is computed from the underlying `Y.Item`; ignore writes so
      // consumers can spread items (`{ ...item, name: 'x' }`) without
      // polluting the Y.Map with a stale id.
      if (prop === ITEM_ID_KEY) return true

      const existingValue = ymap.get(prop)

      if (existingValue instanceof Y.XmlFragment) {
        setOnXmlFragment(ymap, prop, existingValue, value, config)
        return true
      }

      if (existingValue instanceof Y.Array && Array.isArray(value)) {
        setOnYArray(existingValue, value, config)
        return true
      }

      if (existingValue instanceof Y.Map && isPlainObject(value)) {
        setOnYMap(existingValue, value as Record<string, unknown>, config)
        return true
      }

      setReplace(ymap, prop, value, config)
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
      if (prop === ITEM_ID_KEY) {
        return getItemId(ymap) !== undefined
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
  registerProxyTarget(proxy, ymap)
  return proxy
}

function setOnXmlFragment(
  ymap: Y.Map<unknown>,
  prop: string,
  existing: Y.XmlFragment,
  value: unknown,
  config: MaterializeContext,
) {
  if (isRichTextPlaceholder(value)) {
    rehydrateFromPlaceholder(existing, value, config)
    return
  }
  if (isRichText(value)) {
    config.doc.transact(() => {
      ymap.set(prop, value.fragment)
    })
    return
  }
  if (isProseMirrorJson(value)) {
    config.doc.transact(() => {
      existing.delete(0, existing.length)
      populateFragment(existing, value)
    })
    return
  }
  config.doc.transact(() => {
    const ctx: ConversionContext = { pendingFragments: [] }
    ymap.set(prop, toYjs(value, ctx))
    processPendingFragments(ctx)
  })
}

function rehydrateFromPlaceholder(
  existing: Y.XmlFragment,
  placeholder: unknown,
  config: MaterializeContext,
) {
  const ref = getPlaceholderRef(placeholder)
  if (!ref) return
  const source = resolveFragmentById(ref)
  if (!source || source === existing) return
  config.doc.transact(() => {
    existing.delete(0, existing.length)
    cloneFragmentContent(source, existing)
  })
}

function setOnYArray(
  existing: Y.Array<unknown>,
  value: unknown[],
  config: MaterializeContext,
) {
  config.doc.transact(() => {
    const ctx: ConversionContext = { pendingFragments: [] }
    mergeIntoYArray(existing, value, config.doc, ctx)
    processPendingFragments(ctx)
  })
}

function setOnYMap(
  existing: Y.Map<unknown>,
  value: Record<string, unknown>,
  config: MaterializeContext,
) {
  config.doc.transact(() => {
    const ctx: ConversionContext = { pendingFragments: [] }
    const snapshots = snapshotPlaceholderRefs([value])
    mergeIntoYMap(existing, value, config.doc, ctx, snapshots)
    processPendingFragments(ctx)
  })
}

function setReplace(
  ymap: Y.Map<unknown>,
  prop: string,
  value: unknown,
  config: MaterializeContext,
) {
  config.doc.transact(() => {
    if (value === undefined) {
      ymap.set(prop, undefined)
      return
    }
    const ctx: ConversionContext = { pendingFragments: [] }
    const snapshots = snapshotPlaceholderRefs([value])
    ymap.set(prop, toYjs(value, ctx, snapshots))
    processPendingFragments(ctx)
  })
}
