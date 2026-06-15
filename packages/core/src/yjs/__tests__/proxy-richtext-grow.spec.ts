import type * as Y from 'yjs'

import { expect, test } from 'vitest'

import {
  type RichText,
  createYMapProxy,
  isRichText,
  isRichTextPlaceholder,
} from '../proxy/index.js'
import {
  config,
  doc,
  fragmentText,
  pmDoc,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

interface NamedItem {
  name: string
  content: RichText
}

interface Feature {
  icon: string
  title: RichText
  description: string
}

function fragmentOf(item: unknown): Y.XmlFragment {
  const content = (item as { content: unknown }).content
  if (!isRichText(content)) throw new Error('content is not RichText')
  return content.fragment
}

function titleFragment(feature: unknown): Y.XmlFragment {
  const title = (feature as { title: unknown }).title
  if (!isRichText(title)) throw new Error('title is not RichText')
  return title.fragment
}

function nameOf(item: unknown): string {
  return (item as { name: string }).name
}

test('should preserve XmlFragments when setting entire array on parent', () => {
  const ymap = doc.getMap('set-array-richtext')
  const proxy = createYMapProxy<{ features: Feature[] }>(ymap, config)

  proxy.features = [
    {
      icon: 'star',
      title: pmDoc('') as unknown as RichText,
      description: 'First description',
    },
    {
      icon: 'heart',
      title: pmDoc('') as unknown as RichText,
      description: 'Second description',
    },
  ]

  const fragment0 = titleFragment(proxy.features[0])
  const fragment1 = titleFragment(proxy.features[1])

  const json = proxy.toJSON()
  proxy.features = [
    { ...json.features[0], icon: 'bolt', description: 'Updated first' },
    { ...json.features[1], icon: 'sparkles', description: 'Updated second' },
  ] as Feature[]

  expect(titleFragment(proxy.features[0])).toBe(fragment0)
  expect(titleFragment(proxy.features[1])).toBe(fragment1)
  expect(proxy.features[0]!.icon).toBe('bolt')
  expect(proxy.features[1]!.icon).toBe('sparkles')
  expect(proxy.features[0]!.description).toBe('Updated first')
  expect(proxy.features[1]!.description).toBe('Updated second')
})

test('should preserve XmlFragments when array shrinks (element removed)', () => {
  const { fragments, proxy, json } = setupItemsProxy('shrink-array-richtext', [
    { name: 'Item 0', text: '' },
    { name: 'Item 1', text: '' },
    { name: 'Item 2', text: '' },
  ])

  proxy.items = [
    { ...json.items[0], name: 'Item 0 Updated' },
    { ...json.items[1], name: 'Item 1 Updated' },
  ] as NamedItem[]

  expect(proxy.items.length).toBe(2)
  expect(fragmentOf(proxy.items[0]!)).toBe(fragments[0])
  expect(fragmentOf(proxy.items[1]!)).toBe(fragments[1])
  expect(nameOf(proxy.items[0]!)).toBe('Item 0 Updated')
  expect(nameOf(proxy.items[1]!)).toBe('Item 1 Updated')
})

test('should preserve XmlFragments when array grows (element added)', () => {
  const { fragments, proxy, json } = setupItemsProxy('grow-array-richtext', [
    { name: 'Item 0', text: '' },
  ])

  proxy.items = [
    { ...json.items[0], name: 'Item 0 Updated' },
    { name: 'New Item', content: pmDoc('new content') },
  ] as NamedItem[]

  expect(proxy.items.length).toBe(2)
  expect(fragmentOf(proxy.items[0]!)).toBe(fragments[0])
  expect(nameOf(proxy.items[0]!)).toBe('Item 0 Updated')

  const newItem = proxy.items[1]!
  expect(nameOf(newItem)).toBe('New Item')
  expect(fragmentText(fragmentOf(newItem))).toBe('new content')
})

test('should preserve XmlFragment instances when reordering bare richtext array items', () => {
  const ymap = doc.getMap('bare-richtext-reorder')
  const proxy = createYMapProxy<{ items: RichText[] }>(ymap, config)

  proxy.items = [
    pmDoc('First') as unknown as RichText,
    pmDoc('Second') as unknown as RichText,
  ]

  const fragmentFirst = (proxy.items[0] as RichText).fragment
  const fragmentSecond = (proxy.items[1] as RichText).fragment

  const json = proxy.toJSON()
  expect(isRichTextPlaceholder(json.items[0])).toBe(true)
  expect(isRichTextPlaceholder(json.items[1])).toBe(true)

  proxy.items = [json.items[1], json.items[0]] as RichText[]

  expect(proxy.items.length).toBe(2)

  const item0 = proxy.items[0]
  expect(isRichText(item0)).toBe(true)
  expect((item0 as RichText).fragment).toBe(fragmentSecond)

  const item1 = proxy.items[1]
  expect(isRichText(item1)).toBe(true)
  expect((item1 as RichText).fragment).toBe(fragmentFirst)
})

test('should reorder mixed-type objects in array (union with richtext field)', () => {
  const ymap = doc.getMap('mixed-object-reorder')

  type Item =
    | { kind: 'richtext'; content: RichText }
    | { kind: 'plain'; value: string }

  const proxy = createYMapProxy<{ items: Item[] }>(ymap, config)

  proxy.items = [
    { kind: 'plain', value: 'first' },
    { kind: 'richtext', content: pmDoc('Rich content') as unknown as RichText },
    { kind: 'plain', value: 'last' },
  ]

  const fragmentBefore = (proxy.items[1] as { content: RichText }).content
    .fragment

  const json = proxy.toJSON()
  expect(json.items[0]!.kind).toBe('plain')
  expect(json.items[1]!.kind).toBe('richtext')
  expect(json.items[2]!.kind).toBe('plain')

  proxy.items = [json.items[2], json.items[1], json.items[0]] as Item[]

  expect(proxy.items.length).toBe(3)

  const u0 = proxy.items[0] as { kind: string; value?: string }
  expect(u0.kind).toBe('plain')
  expect(u0.value).toBe('last')
  expect('content' in u0).toBe(false)

  const u1 = proxy.items[1] as { kind: string; content?: RichText }
  expect(u1.kind).toBe('richtext')
  expect(isRichText(u1.content)).toBe(true)
  expect((u1.content as RichText).fragment).toBe(fragmentBefore)
  expect(fragmentText((u1.content as RichText).fragment)).toBe('Rich content')

  const u2 = proxy.items[2] as { kind: string; value?: string }
  expect(u2.kind).toBe('plain')
  expect(u2.value).toBe('first')
})

test('should replace XmlFragment when null is assigned', () => {
  const ymap = doc.getMap('richtext-replace-null')
  const proxy = createYMapProxy<{ content: RichText | null }>(ymap, config)

  proxy.content = pmDoc('Hello') as unknown as RichText
  expect(isRichText(proxy.content)).toBe(true)

  proxy.content = null
  expect(proxy.content).toBeNull()
  expect(ymap.get('content')).toBeNull()
})
