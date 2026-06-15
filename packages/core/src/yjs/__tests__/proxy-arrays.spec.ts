import { expect, test } from 'vitest'

import { createYMapProxy } from '../proxy/index.js'
import {
  config,
  createArrayProxy,
  doc,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('should access elements by index', () => {
  const proxy = createArrayProxy([10, 20, 30])

  expect(proxy[0]).toBe(10)
  expect(proxy[1]).toBe(20)
  expect(proxy[2]).toBe(30)
})

test('should return correct length', () => {
  const proxy = createArrayProxy([1, 2, 3, 4, 5])

  expect(proxy.length).toBe(5)
})

test('should set elements by index', () => {
  const proxy = createArrayProxy([1, 2, 3])

  proxy[1] = 99

  expect(proxy[1]).toBe(99)
  expect([...proxy]).toEqual([1, 99, 3])
})

test('should push single item', () => {
  const proxy = createArrayProxy<number>([])

  proxy.push(42)

  expect(proxy.length).toBe(1)
  expect(proxy[0]).toBe(42)
})

test('should push multiple items', () => {
  const proxy = createArrayProxy<number>([])

  proxy.push(1, 2, 3)

  expect(proxy.length).toBe(3)
})

test('should return new length from push', () => {
  const proxy = createArrayProxy([1])

  expect(proxy.push(2, 3)).toBe(3)
})

test('should remove and return last element via pop', () => {
  const proxy = createArrayProxy([1, 2, 3])

  expect(proxy.pop()).toBe(3)
  expect(proxy.length).toBe(2)
})

test('should return undefined from pop on empty array', () => {
  const proxy = createArrayProxy<number>([])

  expect(proxy.pop()).toBeUndefined()
})

test('should remove and return first element via shift', () => {
  const proxy = createArrayProxy([1, 2, 3])

  expect(proxy.shift()).toBe(1)
  expect(proxy.length).toBe(2)
  expect(proxy[0]).toBe(2)
})

test('should return undefined from shift on empty array', () => {
  const proxy = createArrayProxy<number>([])

  expect(proxy.shift()).toBeUndefined()
})

test('should add items to the beginning via unshift', () => {
  const proxy = createArrayProxy([3])

  proxy.unshift(1, 2)

  expect([...proxy]).toEqual([1, 2, 3])
})

test('should return new length from unshift', () => {
  const proxy = createArrayProxy([1])

  expect(proxy.unshift(0)).toBe(2)
})

test('should delete elements via splice', () => {
  const proxy = createArrayProxy([1, 2, 3, 4, 5])

  const deleted = proxy.splice(1, 2)

  expect(deleted).toEqual([2, 3])
  expect([...proxy]).toEqual([1, 4, 5])
})

test('should insert elements via splice', () => {
  const proxy = createArrayProxy([1, 4])

  proxy.splice(1, 0, 2, 3)

  expect([...proxy]).toEqual([1, 2, 3, 4])
})

test('should replace elements via splice', () => {
  const proxy = createArrayProxy([1, 2, 3])

  proxy.splice(1, 1, 99)

  expect([...proxy]).toEqual([1, 99, 3])
})

test('should default deleteCount in splice', () => {
  const ymap = doc.getMap('splice-default')
  const proxy = createYMapProxy<{ items: string[] }>(ymap, config)
  proxy.items = ['a', 'b', 'c', 'd']

  const deleted = proxy.items.splice(1)

  expect(deleted).toEqual(['b', 'c', 'd'])
  expect([...proxy.items]).toEqual(['a'])
})
