import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { createYMapProxy } from '../proxy/index.js'
import {
  config,
  createArrayProxy,
  doc,
  getUnderlyingArray,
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

  const arr = getUnderlyingArray()
  expect(arr.get(1)).toBe(99)
  expect(proxy[1]).toBe(99)
})

test('should push single item', () => {
  const proxy = createArrayProxy<number>([])

  proxy.push(42)

  const arr = getUnderlyingArray()
  expect(arr.length).toBe(1)
  expect(arr.get(0)).toBe(42)
})

test('should push multiple items', () => {
  const proxy = createArrayProxy<number>([])

  proxy.push(1, 2, 3)

  const arr = getUnderlyingArray()
  expect(arr.length).toBe(3)
})

test('should return new length from push', () => {
  const proxy = createArrayProxy([1])

  const newLength = proxy.push(2, 3)

  expect(newLength).toBe(3)
})

test('should remove and return last element via pop', () => {
  const proxy = createArrayProxy([1, 2, 3])

  const popped = proxy.pop()

  const arr = getUnderlyingArray()
  expect(popped).toBe(3)
  expect(arr.length).toBe(2)
})

test('should return undefined from pop on empty array', () => {
  const proxy = createArrayProxy<number>([])

  expect(proxy.pop()).toBeUndefined()
})

test('should remove and return first element via shift', () => {
  const proxy = createArrayProxy([1, 2, 3])

  const shifted = proxy.shift()

  const arr = getUnderlyingArray()
  expect(shifted).toBe(1)
  expect(arr.length).toBe(2)
  expect(arr.get(0)).toBe(2)
})

test('should return undefined from shift on empty array', () => {
  const proxy = createArrayProxy<number>([])

  expect(proxy.shift()).toBeUndefined()
})

test('should add items to the beginning via unshift', () => {
  const proxy = createArrayProxy([3])

  proxy.unshift(1, 2)

  const arr = getUnderlyingArray()
  expect(arr.length).toBe(3)
  expect(arr.get(0)).toBe(1)
  expect(arr.get(1)).toBe(2)
  expect(arr.get(2)).toBe(3)
})

test('should return new length from unshift', () => {
  const proxy = createArrayProxy([1])

  const newLength = proxy.unshift(0)

  expect(newLength).toBe(2)
})

test('should delete elements via splice', () => {
  const proxy = createArrayProxy([1, 2, 3, 4, 5])

  const deleted = proxy.splice(1, 2)

  const arr = getUnderlyingArray()
  expect(deleted).toEqual([2, 3])
  expect(arr.length).toBe(3)
  expect(arr.toJSON()).toEqual([1, 4, 5])
})

test('should insert elements via splice', () => {
  const proxy = createArrayProxy([1, 4])

  proxy.splice(1, 0, 2, 3)

  const arr = getUnderlyingArray()
  expect(arr.toJSON()).toEqual([1, 2, 3, 4])
})

test('should replace elements via splice', () => {
  const proxy = createArrayProxy([1, 2, 3])

  proxy.splice(1, 1, 99)

  const arr = getUnderlyingArray()
  expect(arr.toJSON()).toEqual([1, 99, 3])
})

test('should default deleteCount in splice', () => {
  const ymap = doc.getMap('splice-default')
  const arr = new Y.Array<unknown>()
  arr.push(['a', 'b', 'c', 'd'])
  ymap.set('items', arr)

  const proxy = createYMapProxy<{ items: string[] }>(ymap, config)
  // splice with no deleteCount should remove from start to end
  const deleted = proxy.items.splice(1)

  expect(deleted).toEqual(['b', 'c', 'd'])
  expect(arr.length).toBe(1)
  expect(arr.get(0)).toBe('a')
})
