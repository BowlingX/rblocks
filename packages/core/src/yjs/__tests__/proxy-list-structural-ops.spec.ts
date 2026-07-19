import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { type YArrayProxy, getYTarget } from '../proxy/index.js'
import {
  expectItemFragment,
  fragmentText,
  itemContentFragment,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

const SEED = [
  { name: 'a', text: 'AAA' },
  { name: 'b', text: 'BBB' },
  { name: 'c', text: 'CCC' },
]

function itemIds(proxy: { items: unknown[] }) {
  return proxy.items.map((item) => (item as { __id?: string }).__id)
}

function asList(items: unknown[]) {
  return items as YArrayProxy<unknown>
}

test('duplicateAt inserts a clone with a fresh id below the source', () => {
  const { proxy, fragments, ids } = setupItemsProxy('dup-basic', SEED)

  asList(proxy.items).duplicateAt(1)

  expect(proxy.items.length).toBe(4)
  const next = itemIds(proxy)
  expect(next[0]).toBe(ids[0])
  expect(next[1]).toBe(ids[1])
  expect(next[3]).toBe(ids[2])
  expect(next[2]).not.toBe(ids[1])
  expect(new Set(next).size).toBe(4)

  expectItemFragment(proxy, 0, {
    name: 'a',
    fragment: fragments[0]!,
    text: 'AAA',
  })
  expectItemFragment(proxy, 1, {
    name: 'b',
    fragment: fragments[1]!,
    text: 'BBB',
  })
  expectItemFragment(proxy, 3, {
    name: 'c',
    fragment: fragments[2]!,
    text: 'CCC',
  })

  const clone = itemContentFragment(proxy.items[2])
  expect(clone).not.toBe(fragments[1])
  expect(fragmentText(clone)).toBe('BBB')
})

test('duplicateAt out of range is a no-op', () => {
  const { proxy, ids } = setupItemsProxy('dup-range', SEED)

  asList(proxy.items).duplicateAt(7)

  expect(proxy.items.length).toBe(3)
  expect(itemIds(proxy)).toEqual(ids)
})

test('move rewrites only the order array', () => {
  const { proxy, fragments, ids } = setupItemsProxy('move-basic', SEED)
  const container = getYTarget(proxy.items) as Y.Map<unknown>
  const eventTargets: unknown[] = []
  container.observeDeep((events) => {
    for (const event of events) eventTargets.push(event.target)
  })

  asList(proxy.items).move(0, 2)

  expect(itemIds(proxy)).toEqual([ids[1], ids[2], ids[0]])
  expectItemFragment(proxy, 0, {
    name: 'b',
    fragment: fragments[1]!,
    text: 'BBB',
  })
  expectItemFragment(proxy, 1, {
    name: 'c',
    fragment: fragments[2]!,
    text: 'CCC',
  })
  expectItemFragment(proxy, 2, {
    name: 'a',
    fragment: fragments[0]!,
    text: 'AAA',
  })
  expect(eventTargets.length).toBeGreaterThan(0)
  expect(eventTargets.every((target) => target instanceof Y.Array)).toBe(true)
})

test('move to the same index is a no-op', () => {
  const { proxy, ids } = setupItemsProxy('move-noop', SEED)
  const container = getYTarget(proxy.items) as Y.Map<unknown>
  let eventCount = 0
  container.observeDeep((events) => {
    eventCount += events.length
  })

  asList(proxy.items).move(1, 1)

  expect(itemIds(proxy)).toEqual(ids)
  expect(eventCount).toBe(0)
})
