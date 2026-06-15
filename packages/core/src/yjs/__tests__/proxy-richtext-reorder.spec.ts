import { expect, test } from 'vitest'

import { type RichText, isRichText } from '../proxy/index.js'
import {
  expectFragmentTexts,
  expectItemFragment,
  fragmentText,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('reordering items preserves each fragment instance', () => {
  const { proxy, fragments, json } = setupItemsProxy('reorder-via-refs', [
    { name: 'First', text: 'Hello' },
    { name: 'Second', text: 'World' },
  ])
  expect(fragments[0]).not.toBe(fragments[1])

  proxy.items = [json.items[1], json.items[0]] as {
    name: string
    content: RichText
  }[]

  expectItemFragment(proxy, 0, {
    name: 'Second',
    fragment: fragments[1]!,
    text: 'World',
  })
  expectItemFragment(proxy, 1, {
    name: 'First',
    fragment: fragments[0]!,
    text: 'Hello',
  })
})

test('should swap back array items that only contain richtext fields', () => {
  const { proxy, fragments } = setupItemsProxy('swap-back-richtext-only', [
    { name: 'A', text: 'Alpha' },
    { name: 'B', text: 'Beta' },
    { name: 'C', text: 'Gamma' },
  ])

  expectFragmentTexts(fragments, ['Alpha', 'Beta', 'Gamma'])

  const json1 = proxy.toJSON()
  const step1Value = [json1.items[1], json1.items[0], json1.items[2]]
  proxy.items = step1Value as { name: string; content: RichText }[]

  expect(fragmentText(fragments[1]!)).toBe('Beta')
  expect(fragmentText(fragments[0]!)).toBe('Alpha')

  const step2Value = [step1Value[1], step1Value[0], step1Value[2]]
  proxy.items = step2Value as { name: string; content: RichText }[]

  expectItemFragment(proxy, 0, {
    name: 'A',
    fragment: fragments[0]!,
    text: 'Alpha',
  })
  expectItemFragment(proxy, 1, {
    name: 'B',
    fragment: fragments[1]!,
    text: 'Beta',
  })
  expectItemFragment(proxy, 2, {
    name: 'C',
    fragment: fragments[2]!,
    text: 'Gamma',
  })
})

test('reordering and adding a new ProseMirror JSON item in one operation', () => {
  const { proxy, fragments, json } = setupItemsProxy('reorder-and-add-new', [
    { name: 'First', text: 'Hello' },
    { name: 'Second', text: 'World' },
  ])
  const fragment1 = fragments[1]!

  proxy.items = [
    json.items[1],
    {
      name: 'Brand New',
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'New Content' }],
          },
        ],
      },
    },
    json.items[0],
  ] as { name: string; content: RichText }[]

  expect(proxy.items.length).toBe(3)

  expectItemFragment(proxy, 0, {
    name: 'Second',
    fragment: fragment1,
    text: 'World',
  })

  const item1 = proxy.items[1] as { name: string; content: RichText }
  expect(item1.name).toBe('Brand New')
  expect(isRichText(item1.content)).toBe(true)
  expect(fragmentText(item1.content.fragment)).toBe('New Content')

  const item2 = proxy.items[2] as { name: string; content: RichText }
  expect(item2.name).toBe('First')
  expect(isRichText(item2.content)).toBe(true)
  expect(fragmentText(item2.content.fragment)).toBe('Hello')
})
