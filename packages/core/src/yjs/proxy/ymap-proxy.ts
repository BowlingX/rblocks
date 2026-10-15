import * as Y from 'yjs'

import { isProseMirrorJson } from '#tiptap/json.js'

import type { MaterializeContext, YMapProxy } from './types.js'

import { populateFragment, toYjs } from './conversion.js'
import { yMapToJSON } from './json.js'
import { isListContainer } from './list.js'
import { mergeIntoList, mergeIntoYMap } from './merge.js'
import { isRichTextPlaceholder } from './richtext.js'
import { transactConverting } from './transact.js'
import { ITEM_ID_KEY } from './types.js'
import { registerProxyTarget } from './unwrap.js'
import { isPlainObject } from './utils.js'

const proxyCache = new WeakMap<Y.Map<unknown>, object>()

export function createYMap<T extends Record<string, unknown>>(
  ymap: Y.Map<unknown>,
  config: MaterializeContext,
  itemId?: string,
) {
  const cached = proxyCache.get(ymap)
  if (cached) return cached as YMapProxy<T>

  const members: Record<string | symbol, unknown> = {
    [Symbol.toStringTag]: 'YMapProxy',
    [Symbol.toPrimitive]: () =>
      `[YMapProxy ${JSON.stringify(yMapToJSON(ymap))}]`,
    toJSON: () => yMapToJSON(ymap),
    [ITEM_ID_KEY]: itemId,
  }

  const proxy = new Proxy({} as YMapProxy<T>, {
    get(_, prop) {
      if (typeof prop === 'string' && prop !== ITEM_ID_KEY && ymap.has(prop)) {
        return config.materialize(ymap.get(prop))
      }
      return Object.hasOwn(members, prop) ? members[prop] : undefined
    },

    set(_, prop: string, value: unknown) {
      if (prop !== ITEM_ID_KEY) setProp(ymap, prop, value, config)
      return true
    },

    deleteProperty(_, prop: string) {
      config.doc.transact(() => ymap.delete(prop))
      return true
    },

    has(_, prop) {
      if (Object.hasOwn(members, prop)) return members[prop] !== undefined
      return typeof prop === 'string' && ymap.has(prop)
    },

    ownKeys: () => Array.from(ymap.keys()),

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

function setProp(
  ymap: Y.Map<unknown>,
  prop: string,
  value: unknown,
  config: MaterializeContext,
) {
  const existing = ymap.get(prop)
  if (existing instanceof Y.XmlFragment && isRichTextPlaceholder(value)) return
  if (existing instanceof Y.XmlFragment && isProseMirrorJson(value)) {
    populateFragment(existing, value)
    return
  }
  transactConverting(config, (ctx) => {
    if (isListContainer(existing) && Array.isArray(value)) {
      mergeIntoList(existing, value, ctx)
    } else if (existing instanceof Y.Map && isPlainObject(value)) {
      mergeIntoYMap(existing, value, ctx)
    } else {
      ymap.set(prop, toYjs(value, ctx))
    }
  })
}
