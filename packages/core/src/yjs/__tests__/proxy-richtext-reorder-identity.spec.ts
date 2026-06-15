import type * as Y from 'yjs'

import { expect, test } from 'vitest'

import { type RichText, createYMapProxy, isRichText } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

const pm = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

interface Item {
  content: RichText | Record<string, unknown>
  __id?: string
}

function build(docKey: string, texts: string[]) {
  const ymap = doc.getMap(docKey)
  const proxy = createYMapProxy<{ items: Item[] }>(ymap, config)
  proxy.items = texts.map((t) => ({ content: pm(t) }))
  return proxy
}

function fragmentOf(item: Item): Y.XmlFragment {
  if (!isRichText(item.content)) throw new Error('content is not RichText')
  return item.content.fragment
}

/**
 * The real form round-trip: read the snapshot (richtext fields become
 * `{ type: 'doc' }` placeholders carrying `__id`), reorder it, write it back.
 */
test('reordering preserves each surviving items fragment instance', () => {
  const proxy = build('reorder-identity', ['AAA', 'BBB'])
  const fragA = fragmentOf(proxy.items[0]!)
  const fragB = fragmentOf(proxy.items[1]!)

  const json = proxy.toJSON()
  proxy.items = [json.items[1]!, json.items[0]!] as Item[]

  expect(fragmentOf(proxy.items[0]!)).toBe(fragB)
  expect(fragmentOf(proxy.items[1]!)).toBe(fragA)
  expect(fragmentOf(proxy.items[0]!).toString()).toContain('BBB')
  expect(fragmentOf(proxy.items[1]!).toString()).toContain('AAA')
})

test('removing the first item leaves the surviving items fragments untouched', () => {
  const proxy = build('remove-identity', ['AAA', 'BBB', 'CCC'])
  const fragB = fragmentOf(proxy.items[1]!)
  const fragC = fragmentOf(proxy.items[2]!)

  const json = proxy.toJSON()
  proxy.items = [json.items[1]!, json.items[2]!] as Item[]

  expect(proxy.items.length).toBe(2)
  expect(fragmentOf(proxy.items[0]!)).toBe(fragB)
  expect(fragmentOf(proxy.items[1]!)).toBe(fragC)
})
