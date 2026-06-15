import type * as Y from 'yjs'

import { expect, test } from 'vitest'
import * as YModule from 'yjs'

import {
  RICH_TEXT_PLACEHOLDER,
  RichText,
  createYMapProxy,
  isRichText,
} from '../proxy/index.js'
import {
  config,
  doc,
  fragmentText,
  pmDoc,
  populateFragment,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function itemFragment(value: unknown): Y.XmlFragment {
  if (!isRichText(value)) throw new Error('value is not RichText')
  return value.fragment
}

test('assigning a placeholder leaves a top-level fragment untouched', () => {
  const ymap = doc.getMap('protect-placeholder')
  const fragment = new YModule.XmlFragment()
  ymap.set('content', fragment)

  const proxy = createYMapProxy<{
    content: RichText | typeof RICH_TEXT_PLACEHOLDER
  }>(ymap, config)

  proxy.content = RICH_TEXT_PLACEHOLDER

  expect(ymap.get('content')).toBe(fragment)
})

test('assigning empty ProseMirror JSON keeps the fragment instance', () => {
  const ymap = doc.getMap('protect-object')
  const fragment = new YModule.XmlFragment()
  ymap.set('content', fragment)

  const proxy = createYMapProxy<{ content: RichText | object }>(ymap, config)

  proxy.content = { type: 'doc', content: [] }

  expect(ymap.get('content')).toBe(fragment)
  expect(ymap.get('content')).toBeInstanceOf(YModule.XmlFragment)
})

test('assigning a detached RichText uses that exact fragment', () => {
  const ymap = doc.getMap('allow-richtext')
  ymap.set('content', new YModule.XmlFragment())

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  const newFragment = new YModule.XmlFragment()
  proxy.content = new RichText(newFragment)

  expect(ymap.get('content')).toBe(newFragment)
})

test('assigning an attached RichText clones its fragment', () => {
  const ymap = doc.getMap('clone-attached-richtext')
  const source = new YModule.XmlFragment()
  ymap.set('source', source)
  populateFragment(source, 'Hello')

  const proxy = createYMapProxy<{ source: RichText; target?: RichText }>(
    ymap,
    config,
  )

  proxy.target = proxy.source

  const target = ymap.get('target') as Y.XmlFragment
  expect(target).not.toBe(source)
  expect(fragmentText(target)).toBe('Hello')
})

test('updating an array item with a placeholder preserves its fragment', () => {
  const ymap = doc.getMap('array-preserve')
  const proxy = createYMapProxy<{
    items: {
      title: RichText | typeof RICH_TEXT_PLACEHOLDER
      description: string
    }[]
  }>(ymap, config)

  proxy.items = [{ title: pmDoc('Title') as never, description: 'Some' }]
  const fragment = itemFragment(proxy.items[0]!.title)

  proxy.items[0] = {
    title: RICH_TEXT_PLACEHOLDER,
    description: 'Updated description',
  }

  expect(itemFragment(proxy.items[0]!.title)).toBe(fragment)
  expect(proxy.items[0]!.description).toBe('Updated description')
})

test('updating a deep array item with a placeholder preserves its fragment', () => {
  const ymap = doc.getMap('deep-array-preserve')
  const proxy = createYMapProxy<{
    features: {
      icon: string
      title: RichText | typeof RICH_TEXT_PLACEHOLDER
      description: string
    }[]
  }>(ymap, config)

  proxy.features = [
    { icon: 'star', title: pmDoc('T') as never, description: 'Original' },
  ]
  const fragment = itemFragment(proxy.features[0]!.title)

  proxy.features[0] = {
    icon: 'heart',
    title: RICH_TEXT_PLACEHOLDER,
    description: 'Updated description',
  }

  expect(itemFragment(proxy.features[0]!.title)).toBe(fragment)
  expect(proxy.features[0]!.icon).toBe('heart')
  expect(proxy.features[0]!.description).toBe('Updated description')
  expect(isRichText(proxy.features[0]!.title)).toBe(true)
})

test('updating each item with placeholders preserves all fragments', () => {
  const ymap = doc.getMap('items-update')
  const proxy = createYMapProxy<{
    items: { name: string; content: RichText | typeof RICH_TEXT_PLACEHOLDER }[]
  }>(ymap, config)

  proxy.items = [
    { name: 'First', content: pmDoc('A') as never },
    { name: 'Second', content: pmDoc('B') as never },
  ]
  const frag0 = itemFragment(proxy.items[0]!.content)
  const frag1 = itemFragment(proxy.items[1]!.content)

  proxy.items[0] = { name: 'First Updated', content: RICH_TEXT_PLACEHOLDER }
  proxy.items[1] = { name: 'Second Updated', content: RICH_TEXT_PLACEHOLDER }

  expect(itemFragment(proxy.items[0]!.content)).toBe(frag0)
  expect(itemFragment(proxy.items[1]!.content)).toBe(frag1)
  expect(proxy.items[0]!.name).toBe('First Updated')
  expect(proxy.items[1]!.name).toBe('Second Updated')
})

test('reordering with real ProseMirror JSON updates fragment content', () => {
  const ymap = doc.getMap('reorder-detect')
  const proxy = createYMapProxy<{
    items: { name: string; content: RichText | Record<string, unknown> }[]
  }>(ymap, config)

  proxy.items = [
    { name: 'First', content: pmDoc('Hello') },
    { name: 'Second', content: pmDoc('World') },
  ]

  proxy.items = [
    { name: 'Second', content: pmDoc('World') },
    { name: 'First', content: pmDoc('Hello') },
  ]

  expect(proxy.items[0]!.name).toBe('Second')
  expect(proxy.items[1]!.name).toBe('First')
  expect(fragmentText(itemFragment(proxy.items[0]!.content))).toBe('World')
  expect(fragmentText(itemFragment(proxy.items[1]!.content))).toBe('Hello')
})
