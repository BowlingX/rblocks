import { expect, test } from 'vitest'
import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror'
import * as Y from 'yjs'

import {
  type RichText,
  createYMapProxy,
  getPlaceholderRef,
  isRichText,
  serializeWithFragments,
} from '../proxy/index.js'
import {
  config,
  doc,
  pmSchema,
  populateFragment,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('should serialize RichText values to full ProseMirror JSON', () => {
  const ymap = doc.getMap('serialize-richtext')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  populateFragment(fragment, 'Test content')

  const proxy = createYMapProxy<{ content: RichText; name: string }>(
    ymap,
    config,
  )
  ymap.set('name', 'Test')

  const serialized = serializeWithFragments({
    content: proxy.content,
    name: proxy.name,
  }) as Record<string, unknown>

  expect(serialized['name']).toBe('Test')

  expect(serialized['content']).toEqual({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { textAlign: null },
        content: [{ type: 'text', text: 'Test content' }],
      },
    ],
  })
})

test('should serialize nested RichText in arrays', () => {
  const ymap = doc.getMap('serialize-array-richtext')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item = new Y.Map<unknown>()
  const fragment = new Y.XmlFragment()
  item.set('name', 'Item')
  item.set('content', fragment)
  arr.push([item])

  populateFragment(fragment, 'Hello')

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  const serialized = serializeWithFragments(proxy.items[0]) as Record<
    string,
    unknown
  >

  expect(serialized['name']).toBe('Item')
  expect(serialized['content']).toEqual({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { textAlign: null },
        content: [{ type: 'text', text: 'Hello' }],
      },
    ],
  })
})

test('should return placeholder from RichText.toJSON()', () => {
  const ymap = doc.getMap('richtext-tojson')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  populateFragment(fragment, 'Test')

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)
  const rt = proxy.content
  expect(isRichText(rt)).toBe(true)
  const json = (rt as unknown as RichText).toJSON()
  expect(json).toEqual({ type: 'doc' })
})

test('should clone fragment content when setting richtext placeholder ref on proxy property', () => {
  const ymap = doc.getMap('direct-ref-clone')
  const fragment0 = new Y.XmlFragment()
  const fragment1 = new Y.XmlFragment()
  ymap.set('a', fragment0)
  ymap.set('b', fragment1)

  populateFragment(fragment0, 'Hello')
  populateFragment(fragment1, 'World')

  const proxy = createYMapProxy<{ a: RichText; b: RichText }>(ymap, config)
  const json = proxy.toJSON()
  const refB = getPlaceholderRef(json.b)
  expect(refB).toBeTypeOf('string')

  proxy.a = json.b as unknown as RichText

  const node = yXmlFragmentToProseMirrorRootNode(fragment0, pmSchema)
  expect(node.textContent).toBe('World')
})

test('should handle serializeWithFragments for arrays', () => {
  const ymap = doc.getMap('serialize-array')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  populateFragment(fragment, 'Hello')

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)
  const rt = proxy.content

  const result = serializeWithFragments([rt, 'plain'])
  expect(Array.isArray(result)).toBe(true)
  const arr = result as unknown[]
  expect(arr[1]).toBe('plain')
  expect(arr[0]).toHaveProperty('type', 'doc')
  expect(arr[0]).toHaveProperty('content')
})

test('preserves __id when serialising array-of-object items', () => {
  const ymap = doc.getMap('serialize-id')
  const proxy = createYMapProxy<{ items: { name: string }[] }>(ymap, config)
  proxy.items = [{ name: 'a' }, { name: 'b' }]

  const liveIds = proxy.items.map(
    (item) => (item as unknown as { __id?: string }).__id,
  )
  expect(liveIds.every((id) => /^\d+:\d+$/.test(id ?? ''))).toBe(true)

  const serialized = serializeWithFragments(proxy.items) as {
    __id?: string
    name: string
  }[]

  expect(serialized).toHaveLength(2)
  expect(serialized[0]!.__id).toBe(liveIds[0])
  expect(serialized[1]!.__id).toBe(liveIds[1])
  expect(serialized[0]!.name).toBe('a')
})

test('does not add __id to plain non-proxy objects', () => {
  const result = serializeWithFragments({ name: 'plain' }) as Record<
    string,
    unknown
  >
  expect(result).toEqual({ name: 'plain' })
  expect(result).not.toHaveProperty('__id')
})
