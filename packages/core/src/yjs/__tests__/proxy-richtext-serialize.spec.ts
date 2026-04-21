import { expect, test } from 'vitest'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'

import {
  type RichText,
  createYMapProxy,
  getPlaceholderRef,
  isRichText,
  serializeWithFragments,
} from '../proxy.js'
import { config, doc, pmSchema, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should serialize RichText values to full ProseMirror JSON', () => {
  const ymap = doc.getMap('serialize-richtext')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Test content' }],
        },
      ],
    },
    fragment,
  )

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

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
      ],
    },
    fragment,
  )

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
      { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
    ],
  })
})

test('should return placeholder from RichText.toJSON()', () => {
  const ymap = doc.getMap('richtext-tojson')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Test' }],
        },
      ],
    },
    fragment,
  )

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

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Hello' }],
        },
      ],
    },
    fragment0,
  )
  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'World' }],
        },
      ],
    },
    fragment1,
  )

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

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Hello' }],
        },
      ],
    },
    fragment,
  )

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)
  const rt = proxy.content

  const result = serializeWithFragments([rt, 'plain'])
  expect(Array.isArray(result)).toBe(true)
  const arr = result as unknown[]
  expect(arr[1]).toBe('plain')
  expect(arr[0]).toHaveProperty('type', 'doc')
  expect(arr[0]).toHaveProperty('content')
})
