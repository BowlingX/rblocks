import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should return undefined on unsupported keys', () => {
  const ymap = doc.getMap('myMap')
  ymap.set('name', 'John')
  ymap.set('array', Y.Array.from([1, 2, 3]))

  const proxy = createYMapProxy<{
    name: string
    array: unknown[]
  }>(ymap, config)

  // @ts-expect-error: unsupported operation, testing that throws
  expect(proxy.array.someKey).toBeUndefined()
})

test('should coerce type', () => {
  const ymap = doc.getMap('test')
  ymap.set('name', 'John')
  ymap.set('array', Y.Array.from([1, 2, 3]))

  const proxy = createYMapProxy<{
    name: string
    array: number[]
  }>(ymap, config)

  expect(`${proxy}`).toBe('[YMapProxy {"name":"John","array":[1,2,3]}]')

  expect(`${proxy.array}`).toBe('1,2,3')

  expect(proxy.array.toString()).toBe('1,2,3')
})

test('should get primitive values from Y.Map', () => {
  const ymap = doc.getMap('test')
  ymap.set('name', 'John')
  ymap.set('age', 30)
  ymap.set('active', true)

  const proxy = createYMapProxy<{
    name: string
    age: number
    active: boolean
  }>(ymap, config)

  expect(proxy.name).toBe('John')
  expect(proxy.age).toBe(30)
  expect(proxy.active).toBe(true)
})

test('should set primitive values to Y.Map', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ name: string; count: number }>(ymap, config)

  proxy.name = 'Alice'
  proxy.count = 42

  expect(ymap.get('name')).toBe('Alice')
  expect(ymap.get('count')).toBe(42)
})

test('should delete properties from Y.Map', () => {
  const ymap = doc.getMap('test')
  ymap.set('toRemove', 'value')
  const proxy = createYMapProxy<{ toRemove?: string }>(ymap, config)

  expect(ymap.has('toRemove')).toBe(true)
  delete proxy.toRemove
  expect(ymap.has('toRemove')).toBe(false)
})

test('should check property existence with "in" operator', () => {
  const ymap = doc.getMap('test')
  ymap.set('exists', 'yes')
  const proxy = createYMapProxy<{ exists?: string; missing?: string }>(
    ymap,
    config,
  )

  expect('exists' in proxy).toBe(true)
  expect('missing' in proxy).toBe(false)
})

test('should enumerate keys with Object.keys()', () => {
  const ymap = doc.getMap('test')
  ymap.set('a', 1)
  ymap.set('b', 2)
  ymap.set('c', 3)
  const proxy = createYMapProxy<{ a: number; b: number; c: number }>(
    ymap,
    config,
  )

  const keys = Object.keys(proxy)
  expect(keys).toContain('a')
  expect(keys).toContain('b')
  expect(keys).toContain('c')
  expect(keys).toHaveLength(3)
})

test('should return undefined for missing properties', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ missing?: string }>(ymap, config)

  expect(proxy.missing).toBeUndefined()
})

test('should return the same proxy instance for the same Y.Map', () => {
  const ymap = doc.getMap('test')

  const proxy1 = createYMapProxy(ymap, config)
  const proxy2 = createYMapProxy(ymap, config)

  expect(proxy1).toBe(proxy2)
})

test('should support toJSON()', () => {
  const ymap = doc.getMap('test')
  ymap.set('a', 1)
  ymap.set('b', 'text')
  const proxy = createYMapProxy<{ a: number; b: string }>(ymap, config)

  expect(proxy.toJSON()).toEqual({ a: 1, b: 'text' })
})

test('should support JSON.stringify()', () => {
  const ymap = doc.getMap('test')
  ymap.set('key', 'value')
  const proxy = createYMapProxy<{ key: string }>(ymap, config)

  expect(JSON.stringify(proxy)).toBe('{"key":"value"}')
})

test('should return correct Symbol.toStringTag', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy(ymap, config)

  expect(Object.prototype.toString.call(proxy)).toBe('[object YMapProxy]')
})

test('should report toJSON exists via "in" operator', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy(ymap, config)

  expect('toJSON' in proxy).toBe(true)
})

test('should report Symbol.toStringTag exists via "in" operator', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy(ymap, config)

  expect(Symbol.toStringTag in proxy).toBe(true)
})

test('should wrap mutations in transactions', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ a: number; b: number }>(ymap, config)

  let transactionCount = 0
  doc.on('afterTransaction', () => {
    transactionCount++
  })

  proxy.a = 1
  proxy.b = 2

  // Each set should be a separate transaction
  expect(transactionCount).toBeGreaterThanOrEqual(2)
})

test('should handle null values', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ nullable: string | null }>(ymap, config)

  proxy.nullable = null

  expect(ymap.get('nullable')).toBeNull()
  expect(proxy.nullable).toBeNull()
})

test('should handle undefined value setting', () => {
  const ymap = doc.getMap('test')
  const proxy = createYMapProxy<{ optional?: string }>(ymap, config)

  proxy.optional = undefined

  expect(ymap.get('optional')).toBeUndefined()
  expect(proxy.optional).toBeUndefined()
})
