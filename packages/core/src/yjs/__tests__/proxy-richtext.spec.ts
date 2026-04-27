import { expect, test } from 'vitest'
import * as Y from 'yjs'

import {
  RichText,
  createYMapProxy,
  getPlaceholderRef,
  isRichText,
  isRichTextPlaceholder,
} from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should wrap Y.XmlFragment', () => {
  // XmlFragment is okay to create standalone - it's only an issue
  // when you try to read/write content before integration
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

  expect(ymap.get('content')).toBe(fragment)
})

test('should report isEmpty correctly', () => {
  // Integrate the fragment first to avoid warning when checking isEmpty
  const ymap = doc.getMap('test')
  const emptyFragment = new Y.XmlFragment()
  ymap.set('content', emptyFragment)

  const emptyRichText = new RichText(emptyFragment)

  expect(emptyRichText.isEmpty).toBe(true)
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
  const fragment = new Y.XmlFragment()
  // Integrate fragment first
  ymap.set('content', fragment)

  // Add some content to the fragment
  const textElement = new Y.XmlText('Hello world, this is some text')
  fragment.insert(0, [textElement])

  const proxy = createYMapProxy<{ content: RichText; title: string }>(
    ymap,
    config,
  )
  ymap.set('title', 'Test Title')

  // toJSON should use placeholder instead of serializing the full XmlFragment
  const json = proxy.toJSON()
  expect(isRichTextPlaceholder(json.content)).toBe(true)
  expect(getPlaceholderRef(json.content)).toBeTypeOf('string')
  expect(json.title).toBe('Test Title')
})

test('should serialize nested XmlFragments as placeholders in arrays', () => {
  const ymap = doc.getMap('test')
  const arrayYjs = new Y.Array<Y.Map<unknown>>()
  ymap.set('items', arrayYjs)

  // Create two items with XmlFragments
  const item0 = new Y.Map<unknown>()
  const fragment0 = new Y.XmlFragment()
  fragment0.insert(0, [new Y.XmlText('Item 0 content')])
  item0.set('title', fragment0)
  item0.set('id', '0')

  const item1 = new Y.Map<unknown>()
  const fragment1 = new Y.XmlFragment()
  fragment1.insert(0, [new Y.XmlText('Item 1 content')])
  item1.set('title', fragment1)
  item1.set('id', '1')

  arrayYjs.push([item0, item1])

  const proxy = createYMapProxy<{
    items: Array<{ title: RichText; id: string }>
  }>(ymap, config)

  const json = proxy.toJSON()
  expect(isRichTextPlaceholder(json.items[0]!.title)).toBe(true)
  expect(getPlaceholderRef(json.items[0]!.title)).toBeTypeOf('string')
  expect(json.items[0]!.id).toBe('0')
  expect(isRichTextPlaceholder(json.items[1]!.title)).toBe(true)
  expect(getPlaceholderRef(json.items[1]!.title)).toBeTypeOf('string')
  expect(json.items[1]!.id).toBe('1')
  // Different fragments get different refs
  expect(getPlaceholderRef(json.items[0]!.title)).not.toBe(
    getPlaceholderRef(json.items[1]!.title),
  )
})
