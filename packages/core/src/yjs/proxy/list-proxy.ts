import * as Y from 'yjs'

import type {
  ConversionContext,
  MaterializeContext,
  YArrayProxy,
} from './types.js'

import { cloneYValue } from './clone.js'
import { processPendingFragments, toListItem } from './conversion.js'
import { listContainerToJSON } from './json.js'
import { listItems, listKeys, listLength, listOrder, mintKey } from './list.js'
import { mergeEntryAtKey } from './merge.js'
import { registerProxyTarget } from './unwrap.js'

const proxyCache = new WeakMap<Y.Map<unknown>, unknown[]>()

function toIndex(prop: string | symbol): number | null {
  if (typeof prop !== 'string') return null
  const n = Number(prop)
  return Number.isInteger(n) && n >= 0 ? n : null
}

export function createListProxy<T>(
  container: Y.Map<unknown>,
  config: MaterializeContext,
): YArrayProxy<T> {
  const cached = proxyCache.get(container)
  if (cached) return cached as YArrayProxy<T>

  const wrap = (key: string, items: Y.Map<unknown> = listItems(container)) =>
    config.materialize(items.get(key), key) as T
  const all = () => {
    const items = listItems(container)
    return listKeys(container).map((key) => wrap(key, items))
  }

  const mutators = listMutators(container, config, wrap)
  const readers = listReaders(container, all)

  const proxy = new Proxy([] as unknown as YArrayProxy<T>, {
    get(_, prop) {
      if (prop === 'length') return listLength(container)
      if (typeof prop === 'string') {
        if (Object.hasOwn(mutators, prop)) return mutators[prop]
        if (Object.hasOwn(readers, prop)) return readers[prop]
        const index = toIndex(prop)
        if (index !== null) {
          const key = listOrder(container).get(index)
          return key === undefined ? undefined : wrap(key)
        }
      }
      if (prop === Symbol.toStringTag) return 'YArrayProxy'
      if (prop === Symbol.iterator) {
        return function* () {
          const items = listItems(container)
          for (const key of listKeys(container)) yield wrap(key, items)
        }
      }
    },

    set(_, prop, value) {
      const index = toIndex(prop)
      if (index !== null) {
        setAtIndex(container, index, value, config)
        return true
      }
      if (prop === 'length') return setLength(container, value, config)
      return false
    },

    has(_, prop) {
      if (prop === 'length') return true
      if (typeof prop === 'symbol') {
        return prop === Symbol.iterator || prop === Symbol.toStringTag
      }
      const index = toIndex(prop)
      if (index !== null) return index < listLength(container)
      return (
        prop in Array.prototype ||
        prop === 'toJSON' ||
        Object.hasOwn(mutators, prop)
      )
    },

    ownKeys() {
      const keys: (string | symbol)[] = []
      const len = listLength(container)
      for (let i = 0; i < len; i++) keys.push(String(i))
      keys.push('length')
      return keys
    },

    getOwnPropertyDescriptor(_, prop) {
      if (prop === 'length') {
        return {
          value: listLength(container),
          writable: true,
          enumerable: false,
          configurable: false,
        }
      }
      const index = toIndex(prop)
      if (index !== null && index < listLength(container)) {
        const key = listOrder(container).get(index)
        return {
          value: key === undefined ? undefined : wrap(key),
          writable: true,
          enumerable: true,
          configurable: true,
        }
      }
    },
  })

  proxyCache.set(container, proxy)
  registerProxyTarget(proxy as object, container)
  return proxy
}

function insertItems(
  container: Y.Map<unknown>,
  at: number,
  values: unknown[],
  config: MaterializeContext,
) {
  config.doc.transact(() => {
    const ctx: ConversionContext = { pendingFragments: [] }
    const items = listItems(container)
    const keys = values.map((value) => {
      const key = mintKey()
      items.set(key, toListItem(value, ctx))
      return key
    })
    listOrder(container).insert(at, keys)
    processPendingFragments(ctx)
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
  config.doc.transact(() => {
    const ctx: ConversionContext = { pendingFragments: [] }
    const order = listOrder(container)
    const items = listItems(container)
    if (index < order.length) {
      mergeEntryAtKey(items, order.get(index)!, value, ctx)
    } else {
      const keys: string[] = []
      for (let i = order.length; i < index; i++) {
        const key = mintKey()
        items.set(key, null)
        keys.push(key)
      }
      const key = mintKey()
      items.set(key, toListItem(value, ctx))
      keys.push(key)
      order.push(keys)
    }
    processPendingFragments(ctx)
  })
}

function setLength(
  container: Y.Map<unknown>,
  value: unknown,
  config: MaterializeContext,
) {
  const newLength = Number(value)
  if (Number.isNaN(newLength) || newLength < 0) return false
  config.doc.transact(() => {
    const len = listLength(container)
    if (newLength < len) removeAt(container, newLength, len - newLength)
  })
  return true
}

function listMutators<T>(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  wrap: (key: string) => T,
): Record<string, (...args: unknown[]) => unknown> {
  const itemAt = (index: number) => {
    const key = listOrder(container).get(index)
    return key === undefined ? undefined : wrap(key)
  }
  return {
    push: (...items: unknown[]) => {
      insertItems(container, listLength(container), items, config)
      return listLength(container)
    },
    pop: () => {
      const len = listLength(container)
      if (len === 0) return
      const value = itemAt(len - 1)
      config.doc.transact(() => removeAt(container, len - 1, 1))
      return value
    },
    shift: () => {
      if (listLength(container) === 0) return
      const value = itemAt(0)
      config.doc.transact(() => removeAt(container, 0, 1))
      return value
    },
    unshift: (...items: unknown[]) => {
      insertItems(container, 0, items, config)
      return listLength(container)
    },
    duplicateAt: (index: unknown) => {
      config.doc.transact(() => {
        const order = listOrder(container)
        const key = order.get(index as number)
        if (key === undefined) return
        const items = listItems(container)
        const newKey = mintKey()
        items.set(newKey, cloneYValue(items.get(key)))
        order.insert((index as number) + 1, [newKey])
      })
    },
    move: (fromInput: unknown, toInput: unknown) => {
      config.doc.transact(() => {
        const from = fromInput as number
        const to = toInput as number
        const order = listOrder(container)
        const key = order.get(from)
        if (key === undefined || from === to) return
        order.delete(from, 1)
        order.insert(to, [key])
      })
    },
    splice: (...args: unknown[]) => {
      const start = args[0] as number
      const deleteCount = args[1] as number | undefined
      const items = args.slice(2)
      const deleted: unknown[] = []
      config.doc.transact(() => {
        const len = listLength(container)
        const actualDeleteCount = deleteCount ?? len - start
        for (let i = 0; i < actualDeleteCount && start + i < len; i++) {
          deleted.push(itemAt(start + i))
        }
        if (actualDeleteCount > 0) removeAt(container, start, actualDeleteCount)
        if (items.length > 0) insertItems(container, start, items, config)
      })
      return deleted
    },
  }
}

function listReaders<T>(
  container: Y.Map<unknown>,
  all: () => T[],
): Record<string, unknown> {
  return {
    toJSON: () => listContainerToJSON(container),
    toString: () => all().join(','),
    map: <U>(fn: (item: T, index: number, array: T[]) => U): U[] =>
      all().map((item, i, arr) => fn(item, i, arr)),
    filter: (fn: (item: T, index: number, array: T[]) => boolean): T[] =>
      all().filter((item, i, arr) => fn(item, i, arr)),
    find: (fn: (item: T, index: number, array: T[]) => boolean) =>
      all().find((item, i, arr) => fn(item, i, arr)),
    findIndex: (fn: (item: T, index: number, array: T[]) => boolean) =>
      all().findIndex((item, i, arr) => fn(item, i, arr)),
    indexOf: (searchElement: T, fromIndex?: number) =>
      all().indexOf(searchElement, fromIndex),
    forEach: (fn: (item: T, index: number, array: T[]) => void) =>
      all().forEach((item, i, arr) => fn(item, i, arr)),
    some: (fn: (item: T, index: number, array: T[]) => boolean) =>
      all().some((item, i, arr) => fn(item, i, arr)),
    every: (fn: (item: T, index: number, array: T[]) => boolean) =>
      all().every((item, i, arr) => fn(item, i, arr)),
  }
}
