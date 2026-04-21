import { expect, test } from 'vitest'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'

import {
  RICH_TEXT_PLACEHOLDER,
  type RichText,
  createYMapProxy,
  getPlaceholderRef,
  isRichTextPlaceholder,
} from '../proxy.js'
import { config, doc, pmSchema, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should preserve XmlFragments when setting entire array on parent', () => {
  const ymap = doc.getMap('set-array-richtext')

  const arr = new Y.Array<unknown>()
  ymap.set('features', arr)

  const item0 = new Y.Map<unknown>()
  const fragment0 = new Y.XmlFragment()
  item0.set('icon', 'star')
  item0.set('title', fragment0)
  item0.set('description', 'First description')
  arr.push([item0])

  const item1 = new Y.Map<unknown>()
  const fragment1 = new Y.XmlFragment()
  item1.set('icon', 'heart')
  item1.set('title', fragment1)
  item1.set('description', 'Second description')
  arr.push([item1])

  const proxy = createYMapProxy<{
    features: {
      icon: string
      title: RichText | typeof RICH_TEXT_PLACEHOLDER
      description: string
    }[]
  }>(ymap, config)

  proxy.features = [
    {
      icon: 'bolt',
      title: RICH_TEXT_PLACEHOLDER,
      description: 'Updated first',
    },
    {
      icon: 'sparkles',
      title: RICH_TEXT_PLACEHOLDER,
      description: 'Updated second',
    },
  ]

  const updatedArr = ymap.get('features') as Y.Array<unknown>
  const updatedItem0 = updatedArr.get(0) as Y.Map<unknown>
  const updatedItem1 = updatedArr.get(1) as Y.Map<unknown>

  expect(updatedItem0.get('title')).toBe(fragment0)
  expect(updatedItem1.get('title')).toBe(fragment1)
  expect(updatedItem0.get('icon')).toBe('bolt')
  expect(updatedItem1.get('icon')).toBe('sparkles')
  expect(updatedItem0.get('description')).toBe('Updated first')
  expect(updatedItem1.get('description')).toBe('Updated second')
})

test('should preserve XmlFragments when array shrinks (element removed)', () => {
  const ymap = doc.getMap('shrink-array-richtext')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const fragments: Y.XmlFragment[] = []
  for (let i = 0; i < 3; i++) {
    const item = new Y.Map<unknown>()
    const fragment = new Y.XmlFragment()
    fragments.push(fragment)
    item.set('name', `Item ${i}`)
    item.set('content', fragment)
    arr.push([item])
  }

  const proxy = createYMapProxy<{
    items: {
      name: string
      content: RichText | typeof RICH_TEXT_PLACEHOLDER
    }[]
  }>(ymap, config)

  proxy.items = [
    { name: 'Item 0 Updated', content: RICH_TEXT_PLACEHOLDER },
    { name: 'Item 1 Updated', content: RICH_TEXT_PLACEHOLDER },
  ]

  expect(proxy.items.length).toBe(2)

  const updatedArr = ymap.get('items') as Y.Array<unknown>
  const item0 = updatedArr.get(0) as Y.Map<unknown>
  const item1 = updatedArr.get(1) as Y.Map<unknown>

  expect(item0.get('content')).toBe(fragments[0])
  expect(item1.get('content')).toBe(fragments[1])
  expect(item0.get('name')).toBe('Item 0 Updated')
  expect(item1.get('name')).toBe('Item 1 Updated')
})

test('should preserve XmlFragments when array grows (element added)', () => {
  const ymap = doc.getMap('grow-array-richtext')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item0 = new Y.Map<unknown>()
  const fragment0 = new Y.XmlFragment()
  item0.set('name', 'Item 0')
  item0.set('content', fragment0)
  arr.push([item0])

  const proxy = createYMapProxy<{
    items: {
      name: string
      content: RichText | typeof RICH_TEXT_PLACEHOLDER | string
    }[]
  }>(ymap, config)

  proxy.items = [
    { name: 'Item 0 Updated', content: RICH_TEXT_PLACEHOLDER },
    { name: 'New Item', content: 'new content' },
  ]

  expect(proxy.items.length).toBe(2)

  const updatedArr = ymap.get('items') as Y.Array<unknown>
  const updatedItem0 = updatedArr.get(0) as Y.Map<unknown>
  expect(updatedItem0.get('content')).toBe(fragment0)
  expect(updatedItem0.get('name')).toBe('Item 0 Updated')

  const newItem = updatedArr.get(1) as Y.Map<unknown>
  expect(newItem.get('name')).toBe('New Item')
  expect(newItem.get('content')).toBe('new content')
})

test('should preserve XmlFragment when reordering mixed-type array items', () => {
  const ymap = doc.getMap('mixed-reorder')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const fragment = new Y.XmlFragment()
  arr.push(['plain string'])
  arr.push([fragment])

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Rich content' }],
        },
      ],
    },
    fragment,
  )

  const proxy = createYMapProxy<{
    items: (string | RichText)[]
  }>(ymap, config)

  const json = proxy.toJSON()
  expect(json.items[0]).toBe('plain string')
  expect(isRichTextPlaceholder(json.items[1])).toBe(true)
  const ref = getPlaceholderRef(json.items[1])
  expect(ref).toBeTypeOf('string')

  proxy.items = [json.items[1], json.items[0]] as (string | RichText)[]

  const updatedArr = ymap.get('items') as Y.Array<unknown>
  expect(updatedArr.length).toBe(2)

  const item0 = updatedArr.get(0)
  expect(item0).toBeInstanceOf(Y.XmlFragment)
  const node0 = yXmlFragmentToProseMirrorRootNode(
    item0 as Y.XmlFragment,
    pmSchema,
  )
  expect(node0.textContent).toBe('Rich content')

  const item1 = updatedArr.get(1)
  expect(item1).toBe('plain string')
})

test('should reorder mixed-type objects in array (union with richtext field)', () => {
  const ymap = doc.getMap('mixed-object-reorder')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const richtextItem = new Y.Map<unknown>()
  const fragment = new Y.XmlFragment()
  richtextItem.set('kind', 'richtext')
  richtextItem.set('content', fragment)
  arr.push([richtextItem])

  const plainItem = new Y.Map<unknown>()
  plainItem.set('kind', 'plain')
  plainItem.set('value', 'hello')
  arr.push([plainItem])

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Rich content' }],
        },
      ],
    },
    fragment,
  )

  type Item =
    | { kind: 'richtext'; content: RichText }
    | { kind: 'plain'; value: string }

  const proxy = createYMapProxy<{ items: Item[] }>(ymap, config)

  const json = proxy.toJSON()
  expect(json.items[0]!.kind).toBe('richtext')
  expect(json.items[1]!.kind).toBe('plain')

  proxy.items = [json.items[1], json.items[0]] as Item[]

  const updatedArr = ymap.get('items') as Y.Array<unknown>
  expect(updatedArr.length).toBe(2)

  const u0 = updatedArr.get(0) as Y.Map<unknown>
  expect(u0.get('kind')).toBe('plain')
  expect(u0.get('value')).toBe('hello')
  expect(u0.has('content')).toBe(false)

  const u1 = updatedArr.get(1) as Y.Map<unknown>
  expect(u1.get('kind')).toBe('richtext')
  const f1 = u1.get('content')
  expect(f1).toBeInstanceOf(Y.XmlFragment)
  const node = yXmlFragmentToProseMirrorRootNode(f1 as Y.XmlFragment, pmSchema)
  expect(node.textContent).toBe('Rich content')
})

test('should replace XmlFragment when null is assigned', () => {
  const ymap = doc.getMap('richtext-replace-null')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  const proxy = createYMapProxy<{ content: RichText | null }>(ymap, config)

  proxy.content = null

  expect(ymap.get('content')).toBeNull()
})
