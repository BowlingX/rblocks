import { expect, test } from 'vitest'
import * as Y from 'yjs'

import {
  RichText,
  createYMapProxy,
  isRichText,
  isRichTextPlaceholder,
} from '../proxy/index.js'
import {
  config,
  doc,
  itemContentFragment,
  pmDoc,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('should wrap Y.XmlFragment', () => {
  const fragment = new Y.XmlFragment()
  const richText = new RichText(fragment)

  expect(richText.fragment).toBe(fragment)
})

test('should detect RichText with isRichText()', () => {
  const fragment = new Y.XmlFragment()
  const richText = new RichText(fragment)

  expect(isRichText(richText)).toBe(true)
  expect(isRichText({})).toBe(false)
  expect(isRichText(null)).toBe(false)
  expect(isRichText('string')).toBe(false)
})

test('should convert XmlFragment to RichText when reading from Y.Map', () => {
  const ymap = doc.getMap('test')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  expect(isRichText(proxy.content)).toBe(true)
})

test('should convert RichText back to XmlFragment when writing to Y.Map', () => {
  const ymap = doc.getMap('test')
  const fragment = new Y.XmlFragment()
  const richText = new RichText(fragment)
  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  proxy.content = richText

  expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment)
  expect(isRichText(proxy.content)).toBe(true)
})

test('should use custom renderer in toReactNode()', () => {
  const ymap = doc.getMap('test')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  const mockRenderer = (f: Y.XmlFragment) => `rendered: ${f.toString()}`
  const richText = new RichText(fragment, mockRenderer)

  expect(richText.toReactNode()).toBe('rendered: ')
})

test('should fall back to toString() when no renderer provided', () => {
  const ymap = doc.getMap('test')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  const richText = new RichText(fragment)

  expect(richText.toReactNode()).toBe('')
})

test('should cache RichText instances', () => {
  const ymap = doc.getMap('test')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  const rt1 = proxy.content
  const rt2 = proxy.content

  expect(rt1).toBe(rt2)
})

test('should serialize XmlFragment as placeholder in toJSON for performance', () => {
  const ymap = doc.getMap('test')

  const proxy = createYMapProxy<{ content: RichText; title: string }>(
    ymap,
    config,
  )
  proxy.content = pmDoc('Hello world, this is some text') as unknown as RichText
  proxy.title = 'Test Title'

  const json = proxy.toJSON()
  expect(isRichTextPlaceholder(json.content)).toBe(true)
  expect(json.title).toBe('Test Title')
})

test('should serialize nested XmlFragments as placeholders in arrays', () => {
  const ymap = doc.getMap('test')

  const proxy = createYMapProxy<{
    items: Array<{ title: RichText; id: string }>
  }>(ymap, config)
  proxy.items = [
    { title: pmDoc('Item 0 content') as unknown as RichText, id: '0' },
    { title: pmDoc('Item 1 content') as unknown as RichText, id: '1' },
  ]

  const fragment0 = itemContentFragment({ content: proxy.items[0]!.title })
  const fragment1 = itemContentFragment({ content: proxy.items[1]!.title })
  expect(fragment0).not.toBe(fragment1)

  const json = proxy.toJSON()
  expect(isRichTextPlaceholder(json.items[0]!.title)).toBe(true)
  expect(json.items[0]!.id).toBe('0')
  expect(isRichTextPlaceholder(json.items[1]!.title)).toBe(true)
  expect(json.items[1]!.id).toBe('1')
})
