import * as Y from 'yjs'

import { MAX_INDEX_GAP, parseIndexSegment } from '#utils/index-segment.js'

import type { MaterializeContext, YArrayProxy } from './types.js'

import { toListItem } from './conversion.js'
import { listContainerToJSON, serializeWithFragments } from './json.js'
import {
  indexRange,
  isIndexWithin,
  relativeIndex,
  spliceRange,
} from './list-bounds.js'
import { listItems, listKeys, listLength, listOrder, mintKey } from './list.js'
import { duplicateEntry, mergeEntryAtKey, syncOrder } from './merge.js'
import { transactConverting } from './transact.js'
import { registerProxyTarget } from './unwrap.js'

const proxyCache = new WeakMap<Y.Map<unknown>, unknown[]>()

type Comparator = (a: unknown, b: unknown) => number

type Wrap<T> = (key: string, items?: Y.Map<unknown>) => T

/** Array methods without an own implementation run on a materialized copy. */
function isCopyingArrayMethod(prop: string | symbol): prop is string {
  return (
    typeof prop === 'string' &&
    prop !== 'constructor' &&
    typeof Array.prototype[prop as keyof unknown[]] === 'function'
  )
}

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

  const { itemAt, all, members } = listMembers<T>(
    container,
    config,
    () => proxy,
  )
  const proxy: YArrayProxy<T> = new Proxy([] as unknown as YArrayProxy<T>, {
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

function listMembers<T>(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  self: () => YArrayProxy<T>,
) {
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
    ...listInPlaceOps(container, config, wrap, self),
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
  writeAtKeys(container, config, [[listOrder(container).get(index), value]])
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

function padTo(
  container: Y.Map<unknown>,
  index: number,
  tail: unknown[],
  config: MaterializeContext,
) {
  const length = listLength(container)
  if (index - length > MAX_INDEX_GAP) return false
  const padding = Array.from({ length: index - length }, () => null)
  insertItems(container, length, [...padding, ...tail], config)
  return true
}

function duplicateAt(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  index: number,
) {
  if (!isIndexWithin(index, listLength(container))) return
  config.doc.transact(() => {
    const order = listOrder(container)
    const key = duplicateEntry(listItems(container), order.get(index))
    order.insert(index + 1, [key])
  })
}

function moveItem(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  from: number,
  to: number,
) {
  const length = listLength(container)
  if (
    !isIndexWithin(from, length) ||
    !isIndexWithin(to, length) ||
    from === to
  ) {
    return
  }
  config.doc.transact(() => {
    const order = listOrder(container)
    const key = order.get(from)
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
  const splice = (...args: unknown[]) => {
    const { start, count } = spliceRange(listLength(container), args)
    const items = args.slice(2)
    const deleted: unknown[] = []
    config.doc.transact(() => {
      for (let i = 0; i < count; i++) deleted.push(itemAt(start + i))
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

function compareStrings(a: string, b: string) {
  if (a < b) return -1
  return a > b ? 1 : 0
}

const compareAsStrings: Comparator = (a, b) =>
  compareStrings(String(a), String(b))

const OBJECT_STRING = '[object Object]'

function nativeToString(value: unknown) {
  if (value === undefined) return
  const isObject = typeof value === 'object' && value !== null
  return isObject && !Array.isArray(value) ? OBJECT_STRING : String(value)
}

function undefinedLast(compare: Comparator): Comparator {
  return (a, b) => {
    if (a === undefined || b === undefined) {
      return Number(a === undefined) - Number(b === undefined)
    }
    return compare(a, b)
  }
}

function sortedKeys(
  keys: readonly string[],
  values: readonly unknown[],
  compare: Comparator | undefined,
) {
  const ranked = compare ? values : values.map((value) => nativeToString(value))
  const order = undefinedLast(compare ?? compareAsStrings)
  return keys
    .map((_, index) => index)
    .toSorted((a, b) => order(ranked[a], ranked[b]))
    .map((index) => keys[index]!)
}

function permuteOrder(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  current: readonly string[],
  next: readonly string[],
) {
  config.doc.transact(() => syncOrder(listOrder(container), current, next))
}

function writeAtKeys(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  entries: ReadonlyArray<readonly [string, unknown]>,
) {
  if (entries.length === 0) return
  transactConverting(config, (ctx) => {
    const items = listItems(container)
    for (const [key, value] of entries) mergeEntryAtKey(items, key, value, ctx)
  })
}

function fillList(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  value: unknown,
  start: unknown,
  end: unknown,
) {
  const range = indexRange(listLength(container), start, end)
  const keys = listOrder(container).slice(range.start, range.end)
  writeAtKeys(
    container,
    config,
    keys.map((key) => [key, value] as const),
  )
}

function copyWithinList<T>(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  wrap: Wrap<T>,
  target: unknown,
  start: unknown,
  end: unknown,
) {
  const length = listLength(container)
  const to = relativeIndex(target, length)
  const range = indexRange(length, start, end)
  const count = Math.min(range.end - range.start, length - to)
  if (count <= 0 || to === range.start) return
  const keys = listKeys(container)
  const items = listItems(container)
  const snapshots = Array.from({ length: count }, (_, i) =>
    serializeWithFragments(wrap(keys[range.start + i]!, items)),
  )
  writeAtKeys(
    container,
    config,
    snapshots.map((snapshot, i) => [keys[to + i]!, snapshot] as const),
  )
}

function listInPlaceOps<T>(
  container: Y.Map<unknown>,
  config: MaterializeContext,
  wrap: Wrap<T>,
  self: () => YArrayProxy<T>,
) {
  return {
    sort: (compare?: Comparator) => {
      if (compare !== undefined && typeof compare !== 'function') {
        throw new TypeError(
          'The comparison function must be either a function or undefined',
        )
      }
      const keys = listKeys(container)
      const items = listItems(container)
      const values = keys.map((key) => wrap(key, items))
      permuteOrder(container, config, keys, sortedKeys(keys, values, compare))
      return self()
    },
    reverse: () => {
      const keys = listKeys(container)
      permuteOrder(container, config, keys, keys.toReversed())
      return self()
    },
    fill: (value: unknown, start?: unknown, end?: unknown) => {
      fillList(container, config, value, start, end)
      return self()
    },
    copyWithin: (target: unknown, start: unknown, end?: unknown) => {
      copyWithinList(container, config, wrap, target, start, end)
      return self()
    },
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
