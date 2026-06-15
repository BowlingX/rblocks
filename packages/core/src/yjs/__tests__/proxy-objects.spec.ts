import { expect, test } from 'vitest'
import * as Y from 'yjs'

import {
  type YArrayProxy,
  createYMapProxy,
  isListContainer,
} from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should return proxy for nested Y.Map', () => {
  const ymap = doc.getMap('test')
  const nested = new Y.Map<unknown>([['value', 'nested-value']])
  ymap.set('nested', nested)

  const proxy = createYMapProxy<{ nested: { value: string } }>(ymap, config)

  expect(proxy.nested.value).toBe('nested-value')
})

test('should convert plain objects to Y.Map when setting', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ nested: { x: number; y: number } }>(
    ymap,
    config,
  )

  proxy.nested = { x: 10, y: 20 }

  const nested = ymap.get('nested') as Y.Map<unknown>
  expect(nested).toBeInstanceOf(Y.Map)
  expect(nested.get('x')).toBe(10)
  expect(nested.get('y')).toBe(20)
})

test('should handle deeply nested objects', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{
    level1: { level2: { level3: { value: string } } }
  }>(ymap, config)

  proxy.level1 = { level2: { level3: { value: 'deep' } } }

  expect(proxy.level1.level2.level3.value).toBe('deep')
})

test('should return proxy for nested array', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ items: number[] }>(ymap, config)
  proxy.items = [1, 2, 3]

  expect(proxy.items[0]).toBe(1)
  expect(proxy.items[1]).toBe(2)
  expect(proxy.items[2]).toBe(3)
  expect(proxy.items.length).toBe(3)
})

test('should convert plain arrays to a list container when setting', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ items: string[] }>(ymap, config)

  proxy.items = ['a', 'b', 'c']

  expect(isListContainer(ymap.get('items'))).toBe(true)
  expect(proxy.items.length).toBe(3)
  expect(proxy.items[0]).toBe('a')
})

function expectAbNull(proxy: { items: (string | null | undefined)[] }) {
  expect(proxy.items.length).toBe(3)
  expect(proxy.items[0]).toBe('a')
  expect(proxy.items[1]).toBeNull()
  expect(proxy.items[2]).toBe('b')
}

test('should convert undefined elements in arrays to null', () => {
  const ymap = doc.getMap('testArrayUndefined')
  const proxy = createYMapProxy<{ items: (string | null | undefined)[] }>(
    ymap,
    config,
  )

  proxy.items = ['a', undefined, 'b']

  expectAbNull(proxy)
})

test('should convert undefined to null when pushing to array', () => {
  const ymap = doc.getMap('testArrayPush')
  const proxy = createYMapProxy<{
    items: YArrayProxy<string | null | undefined>
  }>(ymap, config)
  proxy.items = [] as unknown as YArrayProxy<string | null | undefined>

  proxy.items.push('a', undefined as unknown as string, 'b')

  expectAbNull(proxy)
})

test('should update an existing nested Y.Map via direct proxy set', () => {
  const ymap = doc.getMap('direct-ymap-merge')
  const nested = new Y.Map<unknown>()
  nested.set('x', 1)
  nested.set('y', 2)
  ymap.set('data', nested)

  const proxy = createYMapProxy<{
    data: { x: number; y: number }
  }>(ymap, config)

  proxy.data = { x: 10, y: 20 }

  const after = ymap.get('data') as Y.Map<unknown>
  expect(after).toBeInstanceOf(Y.Map)
  expect(after.get('x')).toBe(10)
  expect(after.get('y')).toBe(20)
  expect(proxy.data.x).toBe(10)
  expect(proxy.data.y).toBe(20)
})

test('should pass through Y.js types in toYjs', () => {
  const ymap = doc.getMap('toYjs-passthrough')
  const existingMap = new Y.Map<unknown>()
  existingMap.set('x', 1)

  ymap.set('data', existingMap)

  const proxy = createYMapProxy<{ data: unknown }>(ymap, config)

  const newMap = new Y.Map<unknown>()
  newMap.set('y', 2)
  proxy.data = newMap

  expect(ymap.get('data')).toBe(newMap)
})

test('should return false for non-string has() on map proxy', () => {
  const ymap = doc.getMap('has-nonstring')
  ymap.set('name', 'test')
  const proxy = createYMapProxy<{ name: string }>(ymap, config)

  expect(123 in (proxy as unknown as Record<number, unknown>)).toBe(false)
})

test('should return undefined for getOwnPropertyDescriptor on missing key', () => {
  const ymap = doc.getMap('desc-missing')
  const proxy = createYMapProxy<{ name?: string }>(ymap, config)

  const desc = Object.getOwnPropertyDescriptor(proxy, 'missing')
  expect(desc).toBeUndefined()
})

test('should return undefined for non-string symbol access on map proxy', () => {
  const ymap = doc.getMap('symbol-access')
  ymap.set('name', 'test')
  const proxy = createYMapProxy<{ name: string }>(ymap, config)

  const sym = Symbol('custom')
  expect((proxy as unknown as Record<symbol, unknown>)[sym]).toBeUndefined()
})
