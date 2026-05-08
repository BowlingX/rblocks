import * as Y from 'yjs'

import type {
  ConversionContext,
  MaterializeContext,
  YArrayProxy,
} from './types.js'

import {
  processPendingFragments,
  snapshotPlaceholderRefs,
  toYjsArrayItem,
} from './conversion.js'
import { yArrayToJSON } from './json.js'
import { mergeIntoYMap } from './merge.js'
import { registerProxyTarget } from './unwrap.js'
import { isPlainObject } from './utils.js'

function toIndex(prop: string | symbol): number | null {
  if (typeof prop !== 'string') return null
  const n = Number(prop)
  return Number.isInteger(n) && n >= 0 ? n : null
}

function setAtIndex(
  yarray: Y.Array<unknown>,
  index: number,
  value: unknown,
  config: MaterializeContext,
) {
  config.doc.transact(() => {
    const ctx: ConversionContext = { pendingFragments: [] }
    const snapshots = snapshotPlaceholderRefs([value])
    if (index < yarray.length) {
      replaceAtIndex(yarray, index, value, ctx, snapshots, config)
    } else {
      appendAtIndex(yarray, index, value, ctx, snapshots)
    }
    processPendingFragments(ctx)
  })
}

function replaceAtIndex(
  yarray: Y.Array<unknown>,
  index: number,
  value: unknown,
  ctx: ConversionContext,
  snapshots: ReturnType<typeof snapshotPlaceholderRefs>,
  config: MaterializeContext,
) {
  const existing = yarray.get(index)
  if (existing instanceof Y.Map && isPlainObject(value)) {
    mergeIntoYMap(existing, value, config.doc, ctx, snapshots)
    return
  }
  yarray.delete(index, 1)
  yarray.insert(index, [toYjsArrayItem(value, ctx, snapshots)])
}

function appendAtIndex(
  yarray: Y.Array<unknown>,
  index: number,
  value: unknown,
  ctx: ConversionContext,
  snapshots: ReturnType<typeof snapshotPlaceholderRefs>,
) {
  const gap = index - yarray.length
  if (gap > 0) {
    yarray.push(Array.from({ length: gap }, () => null))
  }
  yarray.push([toYjsArrayItem(value, ctx, snapshots)])
}

function setLength(
  yarray: Y.Array<unknown>,
  value: unknown,
  config: MaterializeContext,
) {
  const newLength = Number(value)
  if (Number.isNaN(newLength) || newLength < 0) return false
  config.doc.transact(() => {
    if (newLength < yarray.length) {
      yarray.delete(newLength, yarray.length - newLength)
    }
  })
  return true
}

const arrayProxyCache = new WeakMap<Y.Array<unknown>, unknown[]>()

export function createYArray<T>(
  yarray: Y.Array<unknown>,
  config: MaterializeContext,
): YArrayProxy<T> {
  const cached = arrayProxyCache.get(yarray)
  if (cached) {
    return cached as YArrayProxy<T>
  }

  const mutators = arrayMutators(yarray, config)
  let readers: Record<string, unknown> | null = null

  const proxy = new Proxy([] as unknown as YArrayProxy<T>, {
    get(_, prop) {
      if (prop === 'length') return yarray.length
      if (typeof prop === 'string') {
        if (Object.hasOwn(mutators, prop)) return mutators[prop]
        readers ??= arrayReaders(yarray, config, proxy as T[])
        if (Object.hasOwn(readers, prop)) return readers[prop]
      }

      if (prop === Symbol.toStringTag) {
        return 'YArrayProxy'
      }
      if (prop === Symbol.toPrimitive) {
        return () => yarray.toJSON().toString()
      }
      if (prop === Symbol.iterator) {
        return function* () {
          for (const item of yarray.toArray()) {
            yield config.materialize(item)
          }
        }
      }

      const index = toIndex(prop)
      if (index !== null) {
        return config.materialize(yarray.get(index))
      }
    },

    set(_, prop, value) {
      const index = toIndex(prop)
      if (index !== null) {
        setAtIndex(yarray, index, value, config)
        return true
      }
      if (prop === 'length') {
        return setLength(yarray, value, config)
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
      const index = toIndex(prop)
      if (index !== null) {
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
      const index = toIndex(prop)
      if (index !== null && index < yarray.length) {
        return {
          value: config.materialize(yarray.get(index)),
          writable: true,
          enumerable: true,
          configurable: true,
        }
      }
    },
  })

  arrayProxyCache.set(yarray, proxy)
  registerProxyTarget(proxy as object, yarray)
  return proxy
}

function arrayMutators(
  yarray: Y.Array<unknown>,
  config: MaterializeContext,
): Record<string, (...args: unknown[]) => unknown> {
  return {
    push: (...items: unknown[]) => {
      config.doc.transact(() => {
        const ctx: ConversionContext = { pendingFragments: [] }
        const snapshots = snapshotPlaceholderRefs(items)
        yarray.push(items.map((i) => toYjsArrayItem(i, ctx, snapshots)))
        processPendingFragments(ctx)
      })
      return yarray.length
    },
    pop: () => {
      if (yarray.length === 0) return
      const lastIndex = yarray.length - 1
      const value = config.materialize(yarray.get(lastIndex))
      config.doc.transact(() => {
        yarray.delete(lastIndex, 1)
      })
      return value
    },
    shift: () => {
      if (yarray.length === 0) return
      const value = config.materialize(yarray.get(0))
      config.doc.transact(() => {
        yarray.delete(0, 1)
      })
      return value
    },
    unshift: (...items: unknown[]) => {
      config.doc.transact(() => {
        const ctx: ConversionContext = { pendingFragments: [] }
        const snapshots = snapshotPlaceholderRefs(items)
        yarray.insert(
          0,
          items.map((i) => toYjsArrayItem(i, ctx, snapshots)),
        )
        processPendingFragments(ctx)
      })
      return yarray.length
    },
    splice: (...args: unknown[]) => {
      const start = args[0] as number
      const deleteCount = args[1] as number | undefined
      const items = args.slice(2)
      const deleted: unknown[] = []
      config.doc.transact(() => {
        const actualDeleteCount = deleteCount ?? yarray.length - start
        for (
          let i = 0;
          i < actualDeleteCount && start + i < yarray.length;
          i++
        ) {
          deleted.push(config.materialize(yarray.get(start + i)))
        }
        const snapshots =
          items.length > 0 ? snapshotPlaceholderRefs(items) : undefined
        yarray.delete(start, actualDeleteCount)
        if (items.length > 0) {
          const ctx: ConversionContext = { pendingFragments: [] }
          yarray.insert(
            start,
            items.map((i) => toYjsArrayItem(i, ctx, snapshots)),
          )
          processPendingFragments(ctx)
        }
      })
      return deleted
    },
  }
}

function arrayReaders<T>(
  yarray: Y.Array<unknown>,
  config: MaterializeContext,
  proxy: T[],
): Record<string, unknown> {
  const wrap = (item: unknown) => config.materialize(item) as T
  return {
    toJSON: () => yArrayToJSON(yarray),
    toString: () => yarray.toJSON().toString(),
    map: <U>(fn: (item: T, index: number, array: T[]) => U): U[] =>
      yarray.toArray().map((item, i) => fn(wrap(item), i, proxy)),
    filter: (fn: (item: T, index: number, array: T[]) => boolean): T[] =>
      yarray.toArray().reduce<T[]>((result, item, i) => {
        const wrapped = wrap(item)
        if (fn(wrapped, i, proxy)) result.push(wrapped)
        return result
      }, []),
    find: (
      fn: (item: T, index: number, array: T[]) => boolean,
    ): T | undefined => {
      const items = yarray.toArray()
      for (let i = 0; i < items.length; i++) {
        const item = wrap(items[i])
        if (fn(item, i, proxy)) return item
      }
      return undefined
    },
    findIndex: (fn: (item: T, index: number, array: T[]) => boolean) => {
      const items = yarray.toArray()
      for (let i = 0; i < items.length; i++) {
        if (fn(wrap(items[i]), i, proxy)) return i
      }
      return -1
    },
    indexOf: (searchElement: T, fromIndex = 0): number => {
      const items = yarray.toArray()
      const startIndex =
        fromIndex < 0 ? Math.max(0, items.length + fromIndex) : fromIndex
      for (let i = startIndex; i < items.length; i++) {
        if (wrap(items[i]) === searchElement) return i
      }
      return -1
    },
    forEach: (fn: (item: T, index: number, array: T[]) => void) => {
      yarray.toArray().forEach((item, i) => fn(wrap(item), i, proxy))
    },
    some: (fn: (item: T, index: number, array: T[]) => boolean) => {
      const items = yarray.toArray()
      for (let i = 0; i < items.length; i++) {
        if (fn(wrap(items[i]), i, proxy)) return true
      }
      return false
    },
    every: (fn: (item: T, index: number, array: T[]) => boolean) => {
      const items = yarray.toArray()
      for (let i = 0; i < items.length; i++) {
        if (!fn(wrap(items[i]), i, proxy)) return false
      }
      return true
    },
  }
}
