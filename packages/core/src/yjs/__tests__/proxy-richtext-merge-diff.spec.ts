import { expect, test } from 'vitest'

import { createYMapProxy, serializeWithFragments } from '../proxy/index.js'
import {
  config,
  doc,
  fragmentOf,
  fragmentText,
  paragraph,
  paragraphs,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

interface ItemSnapshot {
  name: string
  content: { type: string; content: unknown[] }
}

function setupItems(key: string) {
  const ymap = doc.getMap(key)
  const proxy = createYMapProxy<{
    items: { name: string; content: unknown }[]
  }>(ymap, config)
  proxy.items = [
    { name: 'a', content: paragraphs('A1', 'A2') },
    { name: 'b', content: paragraphs('B1', 'B2') },
  ]
  return {
    proxy,
    fragA: fragmentOf(proxy.items[0]!.content),
    fragB: fragmentOf(proxy.items[1]!.content),
  }
}

test('a whole-array write diffs into item fragments', () => {
  const { proxy, fragA, fragB } = setupItems('merge-array')
  const blockA1 = fragA.get(0)
  const blockB1 = fragB.get(0)
  const blockB2 = fragB.get(1)

  const snapshot = serializeWithFragments(proxy) as { items: ItemSnapshot[] }
  snapshot.items[0]!.content.content[1] = paragraph('A2 changed')
  proxy.items = snapshot.items as never

  expect(fragmentOf(proxy.items[0]!.content)).toBe(fragA)
  expect(fragmentOf(proxy.items[1]!.content)).toBe(fragB)
  expect(fragA.get(0)).toBe(blockA1)
  expect(fragB.get(0)).toBe(blockB1)
  expect(fragB.get(1)).toBe(blockB2)
  expect(fragmentText(fragA)).toBe('A1A2 changed')
  expect(fragmentText(fragB)).toBe('B1B2')
})

test('a single-item index write diffs into the item fragment', () => {
  const { proxy, fragA } = setupItems('merge-index')
  const blockA1 = fragA.get(0)

  const item = serializeWithFragments(proxy.items[0]) as ItemSnapshot
  item.content.content[1] = paragraph('A2 changed')
  proxy.items[0] = item as unknown as { name: string; content: unknown }

  expect(fragmentOf(proxy.items[0]!.content)).toBe(fragA)
  expect(fragA.get(0)).toBe(blockA1)
  expect(fragmentText(fragA)).toBe('A1A2 changed')
})
