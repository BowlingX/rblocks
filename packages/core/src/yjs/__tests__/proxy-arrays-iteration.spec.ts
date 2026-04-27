import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { createYMapProxy } from '../proxy/index.js'
import {
  config,
  createArrayProxy,
  doc,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('should support for...of iteration', () => {
  const proxy = createArrayProxy([1, 2, 3])

  const result: number[] = []
  for (const item of proxy) {
    result.push(item)
  }

  expect(result).toEqual([1, 2, 3])
})

test('should support map()', () => {
  const proxy = createArrayProxy([1, 2, 3])

  const doubled = proxy.map((x) => x * 2)

  expect(doubled).toEqual([2, 4, 6])
})

test('should support filter()', () => {
  const proxy = createArrayProxy([1, 2, 3, 4, 5])

  const evens = proxy.filter((x) => x % 2 === 0)

  expect(evens).toEqual([2, 4])
})

test('should support find()', () => {
  const proxy = createArrayProxy([{ id: 1 }, { id: 2 }, { id: 3 }])

  const found = proxy.find((x) => x.id === 2)

  expect(found?.id).toBe(2)
})

test('should return undefined from find() when not found', () => {
  const proxy = createArrayProxy([1, 2, 3])

  expect(proxy.find((x) => x > 100)).toBeUndefined()
})

test('should support findIndex()', () => {
  const proxy = createArrayProxy([10, 20, 30])

  expect(proxy.findIndex((x) => x === 20)).toBe(1)
  expect(proxy.findIndex((x) => x === 100)).toBe(-1)
})

test('should support indexOf()', () => {
  const proxy = createArrayProxy([10, 20, 30, 20, 40])

  expect(proxy.indexOf(20)).toBe(1)
  expect(proxy.indexOf(30)).toBe(2)
  expect(proxy.indexOf(100)).toBe(-1)
  expect(proxy.indexOf(20, 2)).toBe(3)
  expect(proxy.indexOf(20, -3)).toBe(3)
  expect(proxy.indexOf(10, 1)).toBe(-1)
})

test('should support forEach()', () => {
  const proxy = createArrayProxy([1, 2, 3])

  const result: number[] = []
  proxy.forEach((x) => void result.push(x))

  expect(result).toEqual([1, 2, 3])
})

test('should support some()', () => {
  const proxy = createArrayProxy([1, 2, 3])

  expect(proxy.some((x) => x > 2)).toBe(true)
  expect(proxy.some((x) => x > 10)).toBe(false)
})

test('should support every()', () => {
  const proxy = createArrayProxy([2, 4, 6])

  expect(proxy.every((x) => x % 2 === 0)).toBe(true)
  expect(proxy.every((x) => x < 5)).toBe(false)
})

test('should fill gaps with nulls when setting beyond length', () => {
  const proxy = createArrayProxy<string | null>(['a'])

  proxy[3] = 'd'

  expect(proxy.length).toBe(4)
  expect(proxy[0]).toBe('a')
  expect(proxy[1]).toBeNull()
  expect(proxy[2]).toBeNull()
  expect(proxy[3]).toBe('d')
})

test('should truncate array when setting length to smaller value', () => {
  const proxy = createArrayProxy([1, 2, 3, 4, 5])

  proxy.length = 2

  expect(proxy.length).toBe(2)
  expect(proxy.toJSON()).toEqual([1, 2])
})

test('should support Object.keys() on array proxy', () => {
  const proxy = createArrayProxy(['a', 'b', 'c'])

  const keys = Object.keys(proxy)

  expect(keys).toEqual(['0', '1', '2'])
})

test('should support Object.getOwnPropertyDescriptor for indices and length', () => {
  const proxy = createArrayProxy(['a', 'b'])

  const lengthDesc = Object.getOwnPropertyDescriptor(proxy, 'length')
  expect(lengthDesc?.value).toBe(2)
  expect(lengthDesc?.enumerable).toBe(false)

  const indexDesc = Object.getOwnPropertyDescriptor(proxy, '0')
  expect(indexDesc?.value).toBe('a')
  expect(indexDesc?.enumerable).toBe(true)

  const missingDesc = Object.getOwnPropertyDescriptor(proxy, '10')
  expect(missingDesc).toBeUndefined()
})

test('should return false for has() on invalid array proxy prop', () => {
  const ymap = doc.getMap('arr-has-false')
  const arr = new Y.Array<unknown>()
  arr.push([1, 2, 3])
  ymap.set('items', arr)

  const proxy = createYMapProxy<{ items: number[] }>(ymap, config)
  expect('notAMethod' in proxy.items).toBe(false)
})

test('should handle nested Y.Array merge inside mergeIntoYArray', () => {
  const ymap = doc.getMap('nested-yarray-merge')
  const outerArr = new Y.Array<unknown>()
  const innerArr = new Y.Array<unknown>()
  innerArr.push([1, 2, 3])
  outerArr.push([innerArr])
  ymap.set('matrix', outerArr)

  const proxy = createYMapProxy<{ matrix: number[][] }>(ymap, config)
  proxy.matrix = [[10, 20, 30]]

  const result = outerArr.get(0) as Y.Array<unknown>
  expect(result).toBe(innerArr)
  expect(result.get(0)).toBe(10)
  expect(result.get(1)).toBe(20)
  expect(result.get(2)).toBe(30)
})

test('should support array toJSON()', () => {
  const proxy = createArrayProxy([1, 2, 3])
  expect(proxy.toJSON()).toEqual([1, 2, 3])
})

test('should return correct Symbol.toStringTag for array', () => {
  const proxy = createArrayProxy<number>([])
  expect(Object.prototype.toString.call(proxy)).toBe('[object YArrayProxy]')
})

test('should report toJSON exists via "in" on array', () => {
  const proxy = createArrayProxy<number>([])
  expect('toJSON' in proxy).toBe(true)
})

test('should report Symbol.toStringTag exists via "in" on array', () => {
  const proxy = createArrayProxy<number>([])
  expect(Symbol.toStringTag in proxy).toBe(true)
})

test('should report Symbol.iterator exists via "in" on array', () => {
  const proxy = createArrayProxy<number>([])
  expect(Symbol.iterator in proxy).toBe(true)
})

test('should return true for valid indices and false for out-of-bounds', () => {
  const proxy = createArrayProxy([1, 2, 3])
  expect(0 in proxy).toBe(true)
  expect(2 in proxy).toBe(true)
  expect(3 in proxy).toBe(false)
  expect(10 in proxy).toBe(false)
  expect('length' in proxy).toBe(true)
})

test('should return true for array methods in has trap', () => {
  const proxy = createArrayProxy<number>([])
  expect('push' in proxy).toBe(true)
  expect('map' in proxy).toBe(true)
})
