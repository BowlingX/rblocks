import { expect, test } from 'vitest'

import {
  observeDeepTargets,
  expectItemFragment,
  fragmentText,
  itemContentFragment,
  itemIds,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

const SEED = [
  { name: 'a', text: 'AAA' },
  { name: 'b', text: 'BBB' },
]

test('re-writing an identical array produces zero Yjs events', () => {
  const { proxy, json } = setupItemsProxy('identical-write', SEED)
  const events = observeDeepTargets(proxy.items)

  proxy.items = json.items as typeof proxy.items

  expect(events).toHaveLength(0)
})

test('a duplicate-id write (RJSF copy) mints only the copy and clones its content', () => {
  const { proxy, fragments, ids, json } = setupItemsProxy('copy-write', SEED)

  proxy.items = [
    json.items[0]!,
    json.items[1]!,
    { ...json.items[1]! },
  ] as typeof proxy.items

  expect(proxy.items.length).toBe(3)
  const next = itemIds(proxy.items)
  expect(next[0]).toBe(ids[0])
  expect(next[1]).toBe(ids[1])
  expect(next[2]).not.toBe(ids[1])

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
  const clone = itemContentFragment(proxy.items[2])
  expect(clone).not.toBe(fragments[1])
  expect(fragmentText(clone)).toBe('BBB')
})

test('replayed stale writes never churn the surviving originals', () => {
  const { proxy, fragments, ids, json } = setupItemsProxy('stale-replay', SEED)
  const staleItems = [
    json.items[0]!,
    json.items[1]!,
    { ...json.items[1]! },
  ] as typeof proxy.items

  proxy.items = staleItems
  const mintedOnce = itemIds(proxy.items)[2]

  proxy.items = staleItems.map((item) =>
    Object.assign({}, item),
  ) as typeof proxy.items

  const next = itemIds(proxy.items)
  expect(next[0]).toBe(ids[0])
  expect(next[1]).toBe(ids[1])
  expect(next[2]).not.toBe(mintedOnce)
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
  expectItemFragment(proxy, 2, {
    name: 'b',
    fragment: itemContentFragment(proxy.items[2]),
    text: 'BBB',
  })
})

test('an untouched sibling receives zero events from a duplicate-id write', () => {
  const { proxy, json } = setupItemsProxy('sibling-quiet', SEED)
  const events = observeDeepTargets(proxy.items[0])

  proxy.items = [
    json.items[0]!,
    json.items[1]!,
    { ...json.items[1]! },
  ] as typeof proxy.items

  expect(events).toHaveLength(0)
})
