import { expect, test } from 'vitest'

import { createYMapProxy } from '../proxy/index.js'
import {
  config,
  doc,
  fragmentOf,
  fragmentText,
  paragraphs,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function setupContent(key: string, texts: string[]) {
  const ymap = doc.getMap(key)
  const proxy = createYMapProxy<{ content: unknown }>(ymap, config)
  proxy.content = paragraphs(...texts)
  return { proxy, fragment: fragmentOf(proxy.content) }
}

test('changing one block keeps sibling block instances', () => {
  const { proxy, fragment } = setupContent('diff-sibling', ['Alpha', 'Beta'])
  const first = fragment.get(0)
  const second = fragment.get(1)

  proxy.content = paragraphs('Alpha', 'Changed')

  expect(fragment.get(0)).toBe(first)
  expect(fragment.get(1)).toBe(second)
  expect(fragmentText(fragment)).toBe('AlphaChanged')
})

test('changing the first block keeps the trailing block instance', () => {
  const { proxy, fragment } = setupContent('diff-leading', ['Alpha', 'Beta'])
  const second = fragment.get(1)

  proxy.content = paragraphs('Changed', 'Beta')

  expect(fragment.get(1)).toBe(second)
  expect(fragmentText(fragment)).toBe('ChangedBeta')
})

test('an identical write emits no Yjs events', () => {
  const { proxy, fragment } = setupContent('diff-noop', ['Alpha', 'Beta'])
  let events = 0
  fragment.observeDeep(() => {
    events += 1
  })

  proxy.content = paragraphs('Alpha', 'Beta')

  expect(events).toBe(0)
})

test('empty content empties the fragment in place', () => {
  const { proxy, fragment } = setupContent('diff-empty', ['Alpha'])

  proxy.content = { type: 'doc', content: [] }

  expect(fragment.length).toBe(0)
  expect(fragmentOf(proxy.content)).toBe(fragment)
})

test('a parse failure leaves the fragment untouched', () => {
  const { proxy, fragment } = setupContent('diff-throw', ['Alpha', 'Beta'])
  const first = fragment.get(0)

  expect(() => {
    proxy.content = { type: 'doc', content: [{ type: 'bogus' }] }
  }).toThrow('Unknown node type: bogus')

  expect(fragment.get(0)).toBe(first)
  expect(fragmentText(fragment)).toBe('AlphaBeta')
})
