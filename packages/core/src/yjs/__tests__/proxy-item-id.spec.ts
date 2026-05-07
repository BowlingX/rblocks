import { expect, test } from 'vitest'

import { createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

interface Item {
  __id?: string
  name: string
}

function createItemsProxy(initial: Omit<Item, '__id'>[] = []) {
  const ymap = doc.getMap('wrapper')
  const proxy = createYMapProxy<{ items: Item[] }>(ymap, config)
  // Use the proxy's own array setter so each item is materialised as a Y.Map.
  proxy.items = initial
  return proxy
}

test('exposes __id on each array object item', () => {
  const proxy = createItemsProxy([{ name: 'a' }, { name: 'b' }])

  expect(proxy.items[0]!.__id).toMatch(/^\d+:\d+$/)
  expect(proxy.items[1]!.__id).toMatch(/^\d+:\d+$/)
})

test('different items have different __ids', () => {
  const proxy = createItemsProxy([{ name: 'a' }, { name: 'b' }, { name: 'c' }])

  const ids = proxy.items.map((item) => item.__id)
  expect(new Set(ids).size).toBe(3)
})

test('__id is stable across multiple reads of the same item', () => {
  const proxy = createItemsProxy([{ name: 'a' }])

  const idA = proxy.items[0]!.__id
  const idB = proxy.items[0]!.__id
  expect(idA).toBe(idB)
})

test('__id stays the same after mutating sibling fields', () => {
  const proxy = createItemsProxy([{ name: 'before' }])
  const original = proxy.items[0]!.__id

  proxy.items[0]!.name = 'after'

  expect(proxy.items[0]!.__id).toBe(original)
  expect(proxy.items[0]!.name).toBe('after')
})

test('__id stays the same after pushing a new sibling', () => {
  const proxy = createItemsProxy([{ name: 'first' }])
  const firstId = proxy.items[0]!.__id

  proxy.items.push({ name: 'second' })

  expect(proxy.items[0]!.__id).toBe(firstId)
  expect(proxy.items[1]!.__id).not.toBe(firstId)
})

test('a freshly-spliced replacement gets a new __id', () => {
  const proxy = createItemsProxy([{ name: 'a' }, { name: 'b' }, { name: 'c' }])
  const originals = proxy.items.map((i) => i.__id)

  proxy.items.splice(1, 1, { name: 'B' })

  // surrounding items keep their identity, the replaced one gets a new id.
  expect(proxy.items[0]!.__id).toBe(originals[0])
  expect(proxy.items[2]!.__id).toBe(originals[2])
  expect(proxy.items[1]!.__id).not.toBe(originals[1])
})

test('__id is not enumerable (does not appear in Object.keys / spread / JSON)', () => {
  const proxy = createItemsProxy([{ name: 'a' }])
  const item = proxy.items[0]!

  expect(Object.keys(item)).toEqual(['name'])
  const spread = { ...item }
  expect(spread).not.toHaveProperty('__id')
  expect(JSON.stringify(item)).toBe('{"name":"a"}')
})

test('writing to __id is a no-op', () => {
  const proxy = createItemsProxy([{ name: 'a' }])
  const item = proxy.items[0]!
  const original = item.__id

  item.__id = 'mutated'

  expect(item.__id).toBe(original)
  // and the Y.Map is not polluted
  expect(JSON.stringify(item)).toBe('{"name":"a"}')
})

test('spreading an item back through the proxy preserves identity', () => {
  const proxy = createItemsProxy([{ name: 'original' }])
  const original = proxy.items[0]!.__id

  // common pattern: read item, transform, assign back via spread
  const next = { ...proxy.items[0]!, name: 'updated' }
  proxy.items[0] = next

  // because in-place merge is used and __id is filtered out of writes, the
  // underlying Y.Map stays the same and __id is preserved.
  expect(proxy.items[0]!.__id).toBe(original)
  expect(proxy.items[0]!.name).toBe('updated')
})

test('root proxy has no __id', () => {
  const ymap = doc.getMap('wrapper')
  const proxy = createYMapProxy<{ name?: string; __id?: string }>(ymap, config)
  proxy.name = 'foo'

  expect(proxy.__id).toBeUndefined()
})

test('nested Y.Map under another Y.Map (not an array item) has no __id', () => {
  const ymap = doc.getMap('wrapper')
  const proxy = createYMapProxy<{
    details: { author?: string; __id?: string }
  }>(ymap, config)
  proxy.details = { author: 'alice' }

  expect(proxy.details.__id).toBeUndefined()
  expect('__id' in proxy.details).toBe(false)
})

test('an explicit __id in the source object is dropped on write', () => {
  const proxy = createItemsProxy()
  proxy.items.push({ __id: 'forged', name: 'x' })

  const real = proxy.items[0]!.__id
  expect(real).not.toBe('forged')
  expect(real).toMatch(/^\d+:\d+$/)
})
