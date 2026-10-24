import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { getYTarget } from '../proxy/index.js'
import {
  SEED,
  countDeepEvents,
  createArrayProxy,
  expectItemFragment,
  fragmentText,
  itemContentFragment,
  itemIds,
  observeDeepTargets,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('sort without a comparator orders by string value and returns the proxy', () => {
  const proxy = createArrayProxy([10, 9, 1])

  expect(Reflect.apply(proxy.sort, proxy, [])).toBe(proxy)

  expect([...proxy]).toEqual([1, 10, 9])
})

test('sort without a comparator keeps object items in place like Array.prototype.sort', () => {
  const proxy = createArrayProxy([{ name: 'b' }, { name: 'a' }])
  const events = countDeepEvents(proxy)

  proxy.sort()

  expect(proxy.map((item) => item.name)).toEqual(['b', 'a'])
  expect(events()).toBe(0)
})

test('sort rejects a comparator that is neither a function nor undefined', () => {
  const proxy = createArrayProxy([10, 9, 1])
  const events = countDeepEvents(proxy)

  for (const compare of [null, 'x', 0]) {
    expect(() => Reflect.apply(proxy.sort, proxy, [compare])).toThrow(TypeError)
  }
  expect([...proxy]).toEqual([10, 9, 1])
  expect(events()).toBe(0)
})

test('sort applies the comparator', () => {
  const proxy = createArrayProxy([10, 9, 1])

  proxy.sort((a, b) => a - b)

  expect([...proxy]).toEqual([1, 9, 10])
})

test('sort is stable', () => {
  const proxy = createArrayProxy([
    { k: 1, v: 'a' },
    { k: 0, v: 'b' },
    { k: 1, v: 'c' },
  ])

  proxy.sort((a, b) => a.k - b.k)

  expect(proxy.map((item) => item.v)).toEqual(['b', 'a', 'c'])
})

test('sort permutes the order only and keeps ids and fragments', () => {
  const { proxy, fragments, ids } = setupItemsProxy('sort-keys', SEED)
  const targets = observeDeepTargets(proxy.items)

  proxy.items.sort((a, b) => b.name.localeCompare(a.name))

  expect(itemIds(proxy.items)).toEqual([ids[2], ids[1], ids[0]])
  expectItemFragment(proxy, 0, {
    name: 'c',
    fragment: fragments[2]!,
    text: 'CCC',
  })
  expectItemFragment(proxy, 2, {
    name: 'a',
    fragment: fragments[0]!,
    text: 'AAA',
  })
  expect(targets.length).toBeGreaterThan(0)
  expect(targets.every((target) => target instanceof Y.Array)).toBe(true)
})

test('sorting an already sorted list emits no events', () => {
  const proxy = createArrayProxy([1, 2, 3])
  const targets = observeDeepTargets(proxy)

  proxy.sort((a, b) => a - b)

  expect(targets).toEqual([])
})

test('reverse flips the order, keeps fragments and returns the proxy', () => {
  const { proxy, fragments, ids } = setupItemsProxy('reverse', SEED)

  expect(Reflect.apply(proxy.items.reverse, proxy.items, [])).toBe(proxy.items)

  expect(itemIds(proxy.items)).toEqual([ids[2], ids[1], ids[0]])
  expectItemFragment(proxy, 2, {
    name: 'a',
    fragment: fragments[0]!,
    text: 'AAA',
  })

  proxy.items.reverse()

  expect(itemIds(proxy.items)).toEqual(ids)
})

test.each([[9], [9, -2], [9, 1, 2], [9, 5], [9, 0, -5], [9, -5, 1]])(
  'fill(%j) matches Array.prototype.fill',
  (...args) => {
    const expected = [1, 2, 3]
    const proxy = createArrayProxy([1, 2, 3])

    Reflect.apply(Array.prototype.fill, expected, args)
    const result = Reflect.apply(proxy.fill, proxy, args)

    expect(result).toBe(proxy)
    expect([...proxy]).toEqual(expected)
  },
)

test('fill gives every index its own converted copy', () => {
  const proxy = createArrayProxy([{ name: 'a' }, { name: 'b' }, { name: 'c' }])
  const ids = itemIds(proxy)

  Reflect.apply(proxy.fill, proxy, [{ name: 'x' }, 1])

  expect(proxy.map((item) => item.name)).toEqual(['a', 'x', 'x'])
  expect(getYTarget(proxy[1])).not.toBe(getYTarget(proxy[2]))
  expect(itemIds(proxy)).toEqual(ids)
})

test.each([
  [0, 1],
  [1, 0],
  [-1, 0, 1],
  [0, 5],
  [0, 1, 2],
  [2, -2],
])('copyWithin(%j) matches Array.prototype.copyWithin', (...args) => {
  const expected = [1, 2, 3]
  const proxy = createArrayProxy([1, 2, 3])

  Reflect.apply(Array.prototype.copyWithin, expected, args)
  const result = Reflect.apply(proxy.copyWithin, proxy, args)

  expect(result).toBe(proxy)
  expect([...proxy]).toEqual(expected)
})

test('copyWithin copies rich text into the target fragment and leaves the source alone', () => {
  const { proxy, fragments, ids } = setupItemsProxy('copy-within', SEED)

  proxy.items.copyWithin(2, 0, 1)

  expect(itemIds(proxy.items)).toEqual(ids)
  expect((proxy.items[2] as { name: string }).name).toBe('a')
  const copied = itemContentFragment(proxy.items[2])
  expect(copied).toBe(fragments[2])
  expect(copied).not.toBe(fragments[0])
  expect(fragmentText(copied)).toBe('AAA')
  expect(itemContentFragment(proxy.items[0])).toBe(fragments[0])
  expect(fragmentText(fragments[0]!)).toBe('AAA')
})

test('in-place methods are reported as present', () => {
  const proxy = createArrayProxy([1])

  expect('sort' in proxy).toBe(true)
  expect('reverse' in proxy).toBe(true)
  expect(typeof proxy.fill).toBe('function')
  expect(typeof proxy.copyWithin).toBe('function')
})
