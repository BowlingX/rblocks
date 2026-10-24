import { expect, test } from 'vitest'

import { listItems, listKeys } from '../proxy/list.js'
import {
  SEED,
  asList,
  containerOf,
  observeDeepTargets,
  createArrayProxy,
  itemIds,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function expectNoOrphans(proxy: unknown[]) {
  const container = containerOf(proxy)
  expect(listItems(container).size).toBe(listKeys(container).length)
}

const SPLICE_ARGS: unknown[][] = [
  [1, 10],
  [-1],
  [-1, 1],
  [5, 0, 'x'],
  [1, undefined],
  [Number.NaN, 1],
  [1.5, 1],
  [-10, 1],
  [0, -1],
  [1, Number.POSITIVE_INFINITY],
  [],
  [3, 1],
  [-2, 1, 'x'],
  ['1', '1'],
]

test.each(SPLICE_ARGS)(
  'splice(%j) matches Array.prototype.splice',
  (...args) => {
    const expected = ['a', 'b', 'c']
    const proxy = createArrayProxy(['a', 'b', 'c'])

    const expectedDeleted = Reflect.apply(
      Array.prototype.splice,
      expected,
      args,
    )
    const deleted = Reflect.apply(proxy.splice, proxy, args)

    expect(deleted).toEqual(expectedDeleted)
    expect([...proxy]).toEqual(expected)
    expectNoOrphans(proxy)
  },
)

test('splice with a stale index past the end is a no-op', () => {
  const proxy = createArrayProxy(['a', 'b', 'c'])
  const events = observeDeepTargets(proxy)

  expect(proxy.splice(3, 1)).toEqual([])

  expect([...proxy]).toEqual(['a', 'b', 'c'])
  expect(events).toHaveLength(0)
})

test.each([
  [0, 5],
  [-1, 0],
  [0, 3],
  [1.5, 0],
  [Number.NaN, 1],
])('move(%s, %s) out of range leaves the list untouched', (from, to) => {
  const { proxy, ids } = setupItemsProxy('move-range', SEED)
  const events = observeDeepTargets(proxy.items)

  asList(proxy.items).move(from, to)

  expect(itemIds(proxy.items)).toEqual(ids)
  expect(events).toHaveLength(0)
})
