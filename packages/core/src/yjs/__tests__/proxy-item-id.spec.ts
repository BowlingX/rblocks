import { expect, test } from 'vitest'

import { createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

const UUID = /^[0-9a-f-]{36}$/iu

interface Item {
  __id?: string
  name: string
}

function createItemsProxy(initial: Omit<Item, '__id'>[] = []) {
  const ymap = doc.getMap('wrapper')
  const proxy = createYMapProxy<{ items: Item[] }>(ymap, config)
  proxy.items = initial
  return proxy
}

test('exposes a UUID __id on each array object item', () => {
  const proxy = createItemsProxy([{ name: 'a' }, { name: 'b' }])

  expect(proxy.items[0]!.__id).toMatch(UUID)
  expect(proxy.items[1]!.__id).toMatch(UUID)
})

test('different items have different __ids', () => {
  const proxy = createItemsProxy([{ name: 'a' }, { name: 'b' }, { name: 'c' }])

  const ids = proxy.items.map((item) => item.__id)
  expect(new Set(ids).size).toBe(3)
})

test('__id is stable across multiple reads of the same item', () => {
  const proxy = createItemsProxy([{ name: 'a' }])

  expect(proxy.items[0]!.__id).toBe(proxy.items[0]!.__id)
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

  expect(proxy.items[0]!.__id).toBe(originals[0])
  expect(proxy.items[2]!.__id).toBe(originals[2])
  expect(proxy.items[1]!.__id).not.toBe(originals[1])
})

test('__id is not enumerable (absent from Object.keys / spread / JSON.stringify)', () => {
  const proxy = createItemsProxy([{ name: 'a' }])
  const item = proxy.items[0]!

  expect(Object.keys(item)).toEqual(['name'])
  expect({ ...item }).not.toHaveProperty('__id')
  expect(JSON.stringify(item)).toBe('{"name":"a"}')
})

test('writing to __id is a no-op', () => {
  const proxy = createItemsProxy([{ name: 'a' }])
  const item = proxy.items[0]!
  const original = item.__id

  item.__id = 'mutated'

  expect(item.__id).toBe(original)
  expect(JSON.stringify(item)).toBe('{"name":"a"}')
})

test('assigning a plain object at an index reuses the entry, preserving __id', () => {
  const proxy = createItemsProxy([{ name: 'original' }])
  const original = proxy.items[0]!.__id

  proxy.items[0] = { name: 'updated' }

  expect(proxy.items[0]!.__id).toBe(original)
  expect(proxy.items[0]!.name).toBe('updated')
})

test('reordering via toJSON preserves each items __id', () => {
  const proxy = createItemsProxy([{ name: 'a' }, { name: 'b' }])
  const json = proxy.toJSON()

  proxy.items = [json.items[1]!, json.items[0]!]

  expect(proxy.items[0]!.__id).toBe(json.items[1]!.__id)
  expect(proxy.items[1]!.__id).toBe(json.items[0]!.__id)
  expect(proxy.items[0]!.name).toBe('b')
})

test('toJSON carries each items __id', () => {
  const proxy = createItemsProxy([{ name: 'a' }])
  const json = proxy.toJSON()

  expect(json.items[0]!.__id).toMatch(UUID)
  expect(json.items[0]!.name).toBe('a')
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
