import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { type YArrayProxy, createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should return proxy for nested Y.Map', () => {
  const ymap = doc.getMap('test')
  // First set the nested map, then populate it (integrated first)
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

test('should return proxy for nested Y.Array', () => {
  const ymap = doc.getMap('test')
  // Create array with initial values using Y.Array.from()
  const arr = Y.Array.from([1, 2, 3])
  ymap.set('items', arr)

  const proxy = createYMapProxy<{ items: number[] }>(ymap, config)

  expect(proxy.items[0]).toBe(1)
  expect(proxy.items[1]).toBe(2)
  expect(proxy.items[2]).toBe(3)
  expect(proxy.items.length).toBe(3)
})

test('should convert plain arrays to Y.Array when setting', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ items: string[] }>(ymap, config)

  proxy.items = ['a', 'b', 'c']

  const arr = ymap.get('items') as Y.Array<unknown>
  expect(arr).toBeInstanceOf(Y.Array)
  expect(arr.length).toBe(3)
  expect(arr.get(0)).toBe('a')
})

test('should convert undefined elements in arrays to null', () => {
  const ymap = doc.getMap('testArrayUndefined')
  const proxy = createYMapProxy<{ items: (string | null | undefined)[] }>(
    ymap,
    config,
  )

  proxy.items = ['a', undefined, 'b']

  const arr = ymap.get('items') as Y.Array<unknown>
  expect(arr.length).toBe(3)
  expect(arr.get(0)).toBe('a')
  expect(arr.get(1)).toBeNull()
  expect(arr.get(2)).toBe('b')
})

test('should convert undefined to null when pushing to array', () => {
  const ymap = doc.getMap('testArrayPush')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)
  const proxy = createYMapProxy<{
    items: YArrayProxy<string | null | undefined>
  }>(ymap, config)

  proxy.items.push('a', undefined as unknown as string, 'b')

  expect(arr.length).toBe(3)
  expect(arr.get(0)).toBe('a')
  expect(arr.get(1)).toBeNull()
  expect(arr.get(2)).toBe('b')
})

test('should merge plain object into existing Y.Map via direct proxy set', () => {
  const ymap = doc.getMap('direct-ymap-merge')
  const nested = new Y.Map<unknown>()
  nested.set('x', 1)
  nested.set('y', 2)
  ymap.set('data', nested)

  const proxy = createYMapProxy<{
    data: { x: number; y: number }
  }>(ymap, config)

  proxy.data = { x: 10, y: 20 }

  // Should have merged into existing Y.Map, not replaced
  expect(ymap.get('data')).toBe(nested)
  expect(nested.get('x')).toBe(10)
  expect(nested.get('y')).toBe(20)
})

test('should pass through Y.js types in toYjs', () => {
  const ymap = doc.getMap('toYjs-passthrough')
  const existingMap = new Y.Map<unknown>()
  existingMap.set('x', 1)

  ymap.set('data', existingMap)

  const proxy = createYMapProxy<{ data: unknown }>(ymap, config)

  // Setting a Y.Map directly should pass it through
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

test('should return null for placeholder without snapshot in toYjs', () => {
  const ymap = doc.getMap('toYjs-placeholder-null')
  const proxy = createYMapProxy<{ items: unknown[] }>(ymap, config)

  // A placeholder ref with no snapshot in a fresh array should become null
  proxy.items = [{ type: 'doc', _$blocksRef: 'nonexistent' }]

  const arr = ymap.get('items') as Y.Array<unknown>
  expect(arr.get(0)).toBeNull()
})
