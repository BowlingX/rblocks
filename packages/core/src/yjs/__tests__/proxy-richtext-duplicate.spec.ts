import { expect, test } from 'vitest'

import {
  type NamedItem,
  expectItemFragment,
  fragmentText,
  itemContentFragment,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function nameOf(item: unknown): string {
  return (item as { name: string }).name
}

test('should duplicate array item via same ref (copy)', () => {
  const { fragments, proxy, json } = setupItemsProxy('duplicate-item', [
    { name: 'Original', text: 'Hello' },
  ])
  const fragment0 = fragments[0]!

  proxy.items = [
    json.items[0],
    { ...json.items[0], name: 'Copy' },
  ] as NamedItem[]

  expect(proxy.items.length).toBe(2)

  expectItemFragment(proxy, 0, {
    name: 'Original',
    fragment: fragment0,
    text: 'Hello',
  })

  const item1 = proxy.items[1]!
  expect(nameOf(item1)).toBe('Copy')
  const f1 = itemContentFragment(item1)
  expect(f1).not.toBe(fragment0)
  expect(fragmentText(f1)).toBe('Hello')
})

test('should not clone fragments when array items are updated without reordering', () => {
  const { fragments, proxy, json } = setupItemsProxy('no-reorder', [
    { name: 'Item 0', text: 'Content 0' },
    { name: 'Item 1', text: 'Content 1' },
    { name: 'Item 2', text: 'Content 2' },
  ])

  const fragmentChanges: unknown[][] = []
  for (const fragment of fragments) {
    const events: unknown[] = []
    fragmentChanges.push(events)
    fragment.observeDeep((e) => events.push(...e))
  }

  proxy.items = json.items.map((item: Record<string, unknown>, i: number) =>
    Object.assign({}, item, { name: `Updated ${i}` }),
  ) as unknown as NamedItem[]

  for (let i = 0; i < 3; i++) {
    const item = proxy.items[i]!
    expect(itemContentFragment(item)).toBe(fragments[i])
    expect(nameOf(item)).toBe(`Updated ${i}`)
    expect(fragmentText(fragments[i]!)).toBe(`Content ${i}`)
  }

  for (let i = 0; i < 3; i++) {
    expect(fragmentChanges[i]).toEqual([])
  }
})

test('should create multiple clones from same ref when array grows with duplicates', () => {
  const { fragments, proxy, json } = setupItemsProxy('multi-clone', [
    { name: 'Original', text: 'Hello' },
  ])
  const fragment0 = fragments[0]!

  proxy.items = [
    json.items[0],
    { ...json.items[0], name: 'Clone A' },
    { ...json.items[0], name: 'Clone B' },
    { ...json.items[0], name: 'Clone C' },
  ] as NamedItem[]

  expect(proxy.items.length).toBe(4)

  for (let i = 0; i < 4; i++) {
    expect(fragmentText(itemContentFragment(proxy.items[i]!))).toBe('Hello')
  }

  expect(nameOf(proxy.items[0]!)).toBe('Original')
  expect(itemContentFragment(proxy.items[0]!)).toBe(fragment0)

  const names = [1, 2, 3].map((i) => nameOf(proxy.items[i]!))
  expect(names).toEqual(['Clone A', 'Clone B', 'Clone C'])
})
