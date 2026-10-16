import * as Y from 'yjs'

import { parseIndexSegment } from '#utils/index-segment.js'

import type { MaterializeContext, YArrayProxy } from './types.js'

import { cloneYValue } from './clone.js'
import { toListItem } from './conversion.js'
import { listContainerToJSON } from './json.js'
import { listItems, listKeys, listLength, listOrder, mintKey } from './list.js'
import { mergeEntryAtKey } from './merge.js'
import { transactConverting } from './transact.js'
import { registerProxyTarget } from './unwrap.js'

const proxyCache = new WeakMap<Y.Map<unknown>, unknown[]>()

const IN_PLACE_METHODS = new Set(['sort', 'reverse', 'fill', 'copyWithin'])

/** Array methods that leave the array alone run on a materialized copy. */
function isCopyingArrayMethod(prop: string | symbol): prop is string {
  return (
    typeof prop === 'string' &&
    prop !== 'constructor' &&
    !IN_PLACE_METHODS.has(prop) &&
    typeof Array.prototype[prop as keyof unknown[]] === 'function'
  )
}

/** Gaps are stored as null items, so one write may pad at most this many. */
const MAX_LIST_PADDING = 1_000

function toIndex(prop: string | symbol): number | null {
  return typeof prop === 'string' ? (parseIndexSegment(prop) ?? null) : null
}

function indexIn(container: Y.Map<unknown>, prop: string | symbol) {
  const index = toIndex(prop)
  return index !== null && index < listLength(container) ? index : null
}

export function createListProxy<T>(
  container: Y.Map<unknown>,
  config: MaterializeContext,
): YArrayProxy<T> {
  const cached = proxyCache.get(container)
  if (cached) return cached as YArrayProxy<T>

  const { itemAt, all, members } = listMembers<T>(container, config)
  const proxy = new Proxy([] as unknown as YArrayProxy<T>, {
    get(_, prop) {
      if (prop === 'length') return listLength(container)
      if (Object.hasOwn(members, prop)) return members[prop]
      const index = toIndex(prop)
      if (index !== null) return itemAt(index)
      if (isCopyingArrayMethod(prop)) {
        const method = Array.prototype[prop as keyof unknown[]] as (
          ...args: unknown[]
        ) => unknown
        return (...args: unknown[]) => Reflect.apply(method, all(), args)
      }
    },

    set(_, prop, value) {
      if (prop === 'length') return setLength(container, value, config)
      const index = toIndex(prop)
      if (index === null) return false
      return setAtIndex(container, index, value, config)
    },

    has(_, prop) {
      if (prop === 'length' || Object.hasOwn(members, prop)) return true
      if (typeof prop === 'symbol') return false
      return indexIn(container, prop) !== null || isCopyingArrayMethod(prop)
    },

    ownKeys: () => [
      ...Array.from({ length: listLength(container) }, (_, i) => String(i)),
      'length',
    ],

    getOwnPropertyDescriptor(_, prop) {
      if (prop === 'length') {
        const value = listLength(container)
        return { value, writable: true, enumerable: false, configurable: false }
      }
      const index = indexIn(container, prop)
      if (index === null) return
      const value = itemAt(index)
      return { value, writable: true, enumerable: true, configurable: true }
    },
  })

  proxyCache.set(container, proxy)
  registerProxyTarget(proxy as object, container)
  return proxy
}

function listMembers<T>(container: Y.Map<unknown>, config: MaterializeContext) {
  const wrap = (key: string, items: Y.Map<unknown> = listItems(container)) =>
    config.materialize(items.get(key), key) as T
  const itemAt = (index: number) => {
    const key = listOrder(container).get(index)
    return key === undefined ? undefined : wrap(key)
  }
  const all = () => {
    const items = listItems(container)
    return listKeys(container).map((key) => wrap(key, items))
  }
  const members: Record<string | symbol, unknown> = {
    ...listMutators(container, config, itemAt),
    ...listReaders(container, wrap),
  }
  return { itemAt, all, members }
}

function insertItems(
  container: Y.Map<unknown>,
  at: number,
  values: unknown[],
  config: MaterializeContext,
) {
  transactConverting(config, (ctx) => {
    const items = listItems(container)
    const keys = values.map((value) => {
      const key = mintKey()
      items.set(key, toListItem(value, ctx))
      return key
    })
    listOrder(container).insert(at, keys)
  })
}

function removeAt(container: Y.Map<unknown>, at: number, count: number) {
  const order = listOrder(container)
  const items = listItems(container)
  const removed = order.slice(at, at + count)
  order.delete(at, count)
  for (const key of removed) items.delete(key)
}

function setAtIndex(
  container: Y.Map<unknown>,
  index: number,
  value: unknown,
  config: MaterializeContext,
) {
  if (index >= listLength(container)) {
    return padTo(container, index, [value], config)
  }
  const key = listOrder(container).get(index)
  transactConverting(config, (ctx) =>
    mergeEntryAtKey(listItems(container), key, value, ctx),
  )
  return true
}

function setLength(
  container: Y.Map<unknown>,
  value: unknown,
  config: MaterializeContext,
) {
  const newLength = Number(value)
  if (!Number.isInteger(newLength) || newLength < 0) return false
  const length = listLength(container)
  if (newLength < length) {
    config.doc.transact(() =>
      removeAt(container, newLength, length - newLength),
    )
    return true
  }
  return newLength === length || padTo(container, newLength, [], config)
}

/** Fills the list with nulls up to `index` and appends `tail`; refuses to pad more than `MAX_LIST_PADDING`. */
function padTo(
  container: Y.Map<unknown>,
  index: number,
  tail: unknown[],
  config: MaterializeContext,
) {
  const length = listLength(container)
  if (index - length > MAX_LIST_PADDING) return false
  const padding = Array.from({ length: index - length }, () => null)
  insertItems(container, length, [...padding, ...tail], config)
  return true
}

function duplicateAt(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  index: number,
) {
  config.doc.transact(() => {
    const order = listOrder(container)
    const key = order.get(index)
    if (key === undefined) return
    const items = listItems(container)
    const newKey = mintKey()
    items.set(newKey, cloneYValue(items.get(key)))
    order.insert(index + 1, [newKey])
  })
}

function moveItem(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  from: number,
  to: number,
) {
  config.doc.transact(() => {
    const order = listOrder(container)
    const key = order.get(from)
    if (key === undefined || from === to) return
    order.delete(from, 1)
    order.insert(to, [key])
  })
}

function listMutators(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  itemAt: (index: number) => unknown,
) {
  const insert = (at: number, items: unknown[]) => {
    insertItems(container, at, items, config)
    return listLength(container)
  }
  const splice = (start: number, deleteCount?: number, ...items: unknown[]) => {
    const deleted: unknown[] = []
    config.doc.transact(() => {
      const len = listLength(container)
      const count = deleteCount ?? len - start
      for (let i = 0; i < count && start + i < len; i++) {
        deleted.push(itemAt(start + i))
      }
      if (count > 0) removeAt(container, start, count)
      if (items.length > 0) insertItems(container, start, items, config)
    })
    return deleted
  }
  return {
    push: (...items: unknown[]) => insert(listLength(container), items),
    unshift: (...items: unknown[]) => insert(0, items),
    pop: () => {
      const length = listLength(container)
      return length === 0 ? undefined : splice(length - 1, 1)[0]
    },
    shift: () => (listLength(container) === 0 ? undefined : splice(0, 1)[0]),
    splice,
    duplicateAt: (index: number) => duplicateAt(container, config, index),
    move: (from: number, to: number) => moveItem(container, config, from, to),
  }
}

function listReaders<T>(
  container: Y.Map<unknown>,
  wrap: (key: string, items: Y.Map<unknown>) => T,
) {
  return {
    toJSON: () => listContainerToJSON(container),
    [Symbol.toStringTag]: 'YArrayProxy',
    *[Symbol.iterator]() {
      const items = listItems(container)
      for (const key of listKeys(container)) yield wrap(key, items)
    },
  }
}
