import { expect, test } from 'vitest'

import {
  type RichText,
  createYMapProxy,
  isRichText,
  serializeWithFragments,
} from '../proxy/index.js'
import {
  config,
  doc,
  fragmentText,
  pmDoc,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function fragmentOf(value: unknown) {
  if (!isRichText(value)) throw new Error('expected RichText')
  return value.fragment
}

test('reordering a richtext-only array swaps content', () => {
  const ymap = doc.getMap('direct-xmlfragment-array')
  const proxy = createYMapProxy<{ items: RichText[] }>(ymap, config)
  proxy.items = [pmDoc('First') as never, pmDoc('Second') as never]

  const full = serializeWithFragments(proxy) as { items: unknown[] }
  proxy.items = [full.items[1], full.items[0]] as RichText[]

  expect(fragmentText(fragmentOf(proxy.items[0]))).toBe('Second')
  expect(fragmentText(fragmentOf(proxy.items[1]))).toBe('First')
})

test('reordering parent items carries nested arrays and fragments', () => {
  const ymap = doc.getMap('parent-snapshots')
  const proxy = createYMapProxy<{
    items: { tags: string[]; content: RichText }[]
  }>(ymap, config)
  proxy.items = [
    { tags: ['tag-a1', 'tag-a2'], content: pmDoc('Content-A') as never },
    { tags: ['tag-b1', 'tag-b2'], content: pmDoc('Content-B') as never },
  ]

  const frag0 = fragmentOf(proxy.items[0]!.content)
  const frag1 = fragmentOf(proxy.items[1]!.content)

  const json = proxy.toJSON()
  proxy.items = [json.items[1], json.items[0]] as {
    tags: string[]
    content: RichText
  }[]

  expect(proxy.items[0]!.tags[0]).toBe('tag-b1')
  expect(proxy.items[1]!.tags[0]).toBe('tag-a1')
  expect(fragmentOf(proxy.items[0]!.content)).toBe(frag1)
  expect(fragmentOf(proxy.items[1]!.content)).toBe(frag0)
  expect(fragmentText(fragmentOf(proxy.items[0]!.content))).toBe('Content-B')
  expect(fragmentText(fragmentOf(proxy.items[1]!.content))).toBe('Content-A')
})

test('reordering parent items swaps fragments inside nested richtext arrays', () => {
  const ymap = doc.getMap('nested-array-fragment-swap')
  const proxy = createYMapProxy<{
    items: { contents: RichText[] }[]
  }>(ymap, config)
  proxy.items = [
    { contents: [pmDoc('Nested-A') as never] },
    { contents: [pmDoc('Nested-B') as never] },
  ]

  const json = proxy.toJSON()
  proxy.items = [json.items[1], json.items[0]] as { contents: RichText[] }[]

  expect(fragmentText(fragmentOf(proxy.items[0]!.contents[0]))).toBe('Nested-B')
  expect(fragmentText(fragmentOf(proxy.items[1]!.contents[0]))).toBe('Nested-A')
})

test('assigning an array of objects merges nested Y.Map values', () => {
  const ymap = doc.getMap('nested-ymap-merge')
  const proxy = createYMapProxy<{
    list: { config: { value: string } }[]
  }>(ymap, config)
  proxy.list = [{ config: { value: 'original' } }]

  proxy.list = [{ config: { value: 'updated' } }]

  expect(proxy.list[0]!.config.value).toBe('updated')
})
