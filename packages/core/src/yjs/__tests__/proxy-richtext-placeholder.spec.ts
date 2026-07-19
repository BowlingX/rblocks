import { expect, test } from 'vitest'
import * as Y from 'yjs'

import {
  RICH_TEXT_PLACEHOLDER,
  type RichText,
  createYMapProxy,
  isRichText,
  isRichTextPlaceholder,
} from '../proxy/index.js'
import {
  config,
  doc,
  fragmentText,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

const pm = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

test('a bare { type: doc } (a fresh RJSF default) is NOT a placeholder', () => {
  expect(isRichTextPlaceholder({ type: 'doc' })).toBe(false)
  expect(isRichTextPlaceholder({ type: 'doc', content: [] })).toBe(false)
})

test('the canonical RICH_TEXT_PLACEHOLDER IS a placeholder', () => {
  expect(isRichTextPlaceholder(RICH_TEXT_PLACEHOLDER)).toBe(true)
})

test('toJSON marks an existing fragment as a placeholder', () => {
  const ymap = doc.getMap('ph-tojson')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  const json = proxy.toJSON()
  expect(isRichTextPlaceholder(json.content)).toBe(true)
})

test('a new item with a bare doc default gets its own empty fragment', () => {
  const ymap = doc.getMap('new-item')
  const proxy = createYMapProxy<{
    items: { content: RichText | Record<string, unknown> }[]
  }>(ymap, config)
  proxy.items = [{ content: pm('Existing') }]
  const existing = proxy.items[0]!.content
  if (!isRichText(existing)) throw new Error('expected RichText')

  proxy.items = [{ content: pm('Existing') }, { content: { type: 'doc' } }]

  const created = proxy.items[1]!.content
  expect(isRichText(created)).toBe(true)
  expect((created as RichText).fragment).not.toBe(existing.fragment)
  expect((created as RichText).isEmpty).toBe(true)
})

test('a placeholder on a freshly minted item becomes an empty fragment', () => {
  const ymap = doc.getMap('ph-minted')
  const proxy = createYMapProxy<{
    items: { content: RichText | Record<string, unknown>; __id?: string }[]
  }>(ymap, config)
  proxy.items = [{ content: pm('Existing') }]
  const existing = proxy.items[0]!.content
  if (!isRichText(existing)) throw new Error('expected RichText')

  const json = proxy.toJSON()
  proxy.items = [
    json.items[0]!,
    { content: json.items[0]!.content, __id: 'phantom-key' },
  ]

  expect((proxy.items[0]!.content as RichText).fragment).toBe(existing.fragment)
  const minted = proxy.items[1]!.content
  expect(isRichText(minted)).toBe(true)
  expect((minted as RichText).isEmpty).toBe(true)
})

test('reordering via toJSON placeholders keeps each item with its own fragment', () => {
  const ymap = doc.getMap('reorder-ph')
  const proxy = createYMapProxy<{
    items: { content: RichText | Record<string, unknown> }[]
  }>(ymap, config)
  proxy.items = [{ content: pm('A') }, { content: pm('B') }]

  const json = proxy.toJSON()
  expect(isRichTextPlaceholder(json.items[0]!.content)).toBe(true)

  proxy.items = [json.items[1]!, json.items[0]!]

  const first = proxy.items[0]!.content
  const second = proxy.items[1]!.content
  if (!isRichText(first) || !isRichText(second)) {
    throw new Error('expected RichText after reorder')
  }
  expect(fragmentText(first.fragment)).toBe('B')
  expect(fragmentText(second.fragment)).toBe('A')
})
