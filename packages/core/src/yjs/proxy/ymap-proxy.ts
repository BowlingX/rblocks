import * as Y from 'yjs'

import { isProseMirrorJson } from '#tiptap/json.js'

import type {
  ConversionContext,
  MaterializeContext,
  YMapProxy,
} from './types.js'

import { cloneFragmentIfAttached } from './clone.js'
import {
  populateFragment,
  processPendingFragments,
  toYjs,
} from './conversion.js'
import { yMapToJSON } from './json.js'
import { isListContainer } from './list.js'
import { mergeIntoList, mergeIntoYMap } from './merge.js'
import { isRichText, isRichTextPlaceholder } from './richtext.js'
import { ITEM_ID_KEY } from './types.js'
import { registerProxyTarget } from './unwrap.js'
import { isPlainObject } from './utils.js'

const proxyCache = new WeakMap<Y.Map<unknown>, object>()

export function createYMap<T extends Record<string, unknown>>(
  ymap: Y.Map<unknown>,
  config: MaterializeContext,
  itemId?: string,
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
        return itemId
      }

      if (typeof prop !== 'string') {
        return
      }

      const value = ymap.get(prop)
      return config.materialize(value)
    },

    set(_, prop: string, value: unknown) {
      if (prop === ITEM_ID_KEY) return true

      const existingValue = ymap.get(prop)

      if (existingValue instanceof Y.XmlFragment) {
        setOnXmlFragment(ymap, prop, existingValue, value, config)
        return true
      }

      if (isListContainer(existingValue) && Array.isArray(value)) {
        config.doc.transact(() => {
          const ctx: ConversionContext = { pendingFragments: [] }
          mergeIntoList(existingValue, value, ctx)
          processPendingFragments(ctx)
        })
        return true
      }

      if (existingValue instanceof Y.Map && isPlainObject(value)) {
        config.doc.transact(() => {
          const ctx: ConversionContext = { pendingFragments: [] }
          mergeIntoYMap(existingValue, value as Record<string, unknown>, ctx)
          processPendingFragments(ctx)
        })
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
        return itemId !== undefined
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
    return
  }
  if (isRichText(value)) {
    config.doc.transact(() => {
      ymap.set(prop, cloneFragmentIfAttached(value.fragment))
    })
    return
  }
  if (isProseMirrorJson(value)) {
    config.doc.transact(() => {
      existing.delete(0, existing.length)
      if (Array.isArray(value.content) && value.content.length > 0) {
        populateFragment(existing, value)
      }
    })
    return
  }
  setReplace(ymap, prop, value, config)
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
    ymap.set(prop, toYjs(value, ctx))
    processPendingFragments(ctx)
  })
}
