import { expect, test } from 'vitest'

import { type RichText, createYMapProxy } from '../proxy/index.js'
import {
  type NamedItem,
  config,
  doc,
  expectClonedSibling,
  fragmentText,
  itemContentFragment,
  pmDoc,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function namedItem(name: string, text: string): NamedItem {
  return { name, content: pmDoc(text) as never }
}

test('proxy.items.push appends a new richtext item without touching the original', () => {
  const { proxy, fragments } = setupItemsProxy('mut-push', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items.push(namedItem('Copy', 'Hello'))

  expect(proxy.items.length).toBe(2)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    cloneIndex: 1,
    text: 'Hello',
    ctx: 'push',
  })
})

test('proxy.items.unshift prepends a new richtext item without touching the original', () => {
  const { proxy, fragments } = setupItemsProxy('mut-unshift', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items.unshift(namedItem('Prepended', 'Hello'))

  expect(proxy.items.length).toBe(2)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    originalIndex: 1,
    cloneIndex: 0,
    text: 'Hello',
    ctx: 'unshift',
  })
})

test('proxy.items.splice insert adds a new richtext item without touching the original', () => {
  const { proxy, fragments } = setupItemsProxy('mut-splice', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items.splice(1, 0, namedItem('Spliced', 'Hello'))

  expect(proxy.items.length).toBe(2)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    cloneIndex: 1,
    text: 'Hello',
    ctx: 'splice',
  })
})

test('proxy.items[index] = ... replaces the item with a fresh fragment', () => {
  const { proxy, fragments } = setupItemsProxy('mut-set', [
    { name: 'Original', text: 'Hello' },
    { name: 'Other', text: 'World' },
  ])

  proxy.items[1] = namedItem('Replaced', 'Hello')

  expect(itemContentFragment(proxy.items[0])).toBe(fragments[0]!)
  expect(fragmentText(itemContentFragment(proxy.items[1]))).toBe('Hello')
})

test('proxy.items[outOfRange] = ... grows the array and fills the new slot', () => {
  const { proxy, fragments } = setupItemsProxy('mut-far', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items[5] = namedItem('Far', 'Hello')

  expect(proxy.items.length).toBe(6)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    cloneIndex: 5,
    text: 'Hello',
    ctx: 'index-set out-of-range',
  })
})

test('YMap proxy set with richtext content creates a fresh fragment', () => {
  const ymap = doc.getMap('ymap-set')
  const proxy = createYMapProxy<{
    first: RichText
    second?: { content: RichText }
  }>(ymap, config)
  proxy.first = pmDoc('Hello') as never

  const fragment0 = proxy.first.fragment

  proxy.second = { content: pmDoc('Hello') as never }

  const f = proxy.second!.content.fragment
  expect(f).not.toBe(fragment0)
  expect(fragmentText(f)).toBe('Hello')
})

test('YMap proxy set into an EXISTING Y.Map (merge path) replaces fragment content', () => {
  const ymap = doc.getMap('ymap-merge')
  const proxy = createYMapProxy<{
    first: RichText
    second: { content: RichText }
  }>(ymap, config)
  proxy.first = pmDoc('Hello') as never
  proxy.second = { content: pmDoc('') as never }

  const placeholderFragment = proxy.second.content.fragment

  proxy.second = { content: pmDoc('Hello') as never }

  const f = proxy.second.content.fragment
  expect(f).toBe(placeholderFragment)
  expect(fragmentText(f)).toBe('Hello')
})
