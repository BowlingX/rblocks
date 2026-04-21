import { expect, test } from 'vitest'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'

import { type RichText, createYMapProxy } from '../proxy.js'
import { config, doc, pmSchema, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should handle direct XmlFragment items in mergeIntoYArray', () => {
  const ymap = doc.getMap('direct-xmlfragment-array')
  const arr = new Y.Array<unknown>()

  const fragment0 = new Y.XmlFragment()
  const fragment1 = new Y.XmlFragment()
  arr.push([fragment0, fragment1])
  ymap.set('items', arr)

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'First' }],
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
          content: [{ type: 'text', text: 'Second' }],
        },
      ],
    },
    fragment1,
  )

  const proxy = createYMapProxy<{ items: RichText[] }>(ymap, config)
  const json = proxy.toJSON()

  proxy.items = [json.items[1], json.items[0]] as RichText[]

  expect(arr.get(0)).toBe(fragment0)
  expect(arr.get(1)).toBe(fragment1)
  const node0 = yXmlFragmentToProseMirrorRootNode(fragment0, pmSchema)
  const node1 = yXmlFragmentToProseMirrorRootNode(fragment1, pmSchema)
  expect(node0.textContent).toBe('Second')
  expect(node1.textContent).toBe('First')
})

test('should pass parentSnapshots into nested mergeIntoYArray', () => {
  const ymap = doc.getMap('parent-snapshots')
  const outerArr = new Y.Array<unknown>()

  const item0 = new Y.Map<unknown>()
  const innerArr0 = new Y.Array<unknown>()
  innerArr0.push(['tag-a1', 'tag-a2'])
  const frag0 = new Y.XmlFragment()
  item0.set('tags', innerArr0)
  item0.set('content', frag0)
  outerArr.push([item0])

  const item1 = new Y.Map<unknown>()
  const innerArr1 = new Y.Array<unknown>()
  innerArr1.push(['tag-b1', 'tag-b2'])
  const frag1 = new Y.XmlFragment()
  item1.set('tags', innerArr1)
  item1.set('content', frag1)
  outerArr.push([item1])

  ymap.set('items', outerArr)

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Content-A' }],
        },
      ],
    },
    frag0,
  )
  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Content-B' }],
        },
      ],
    },
    frag1,
  )

  const proxy = createYMapProxy<{
    items: { tags: string[]; content: RichText }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  proxy.items = [json.items[1], json.items[0]] as {
    tags: string[]
    content: RichText
  }[]

  expect(innerArr0.get(0)).toBe('tag-b1')
  expect(innerArr1.get(0)).toBe('tag-a1')
  const node0 = yXmlFragmentToProseMirrorRootNode(frag0, pmSchema)
  const node1 = yXmlFragmentToProseMirrorRootNode(frag1, pmSchema)
  expect(node0.textContent).toBe('Content-B')
  expect(node1.textContent).toBe('Content-A')
})

test('should swap fragments inside nested Y.Arrays when reordering parent items', () => {
  const ymap = doc.getMap('nested-array-fragment-swap')
  const outerArr = new Y.Array<unknown>()

  const item0 = new Y.Map<unknown>()
  const innerArr0 = new Y.Array<unknown>()
  const frag0 = new Y.XmlFragment()
  innerArr0.push([frag0])
  item0.set('contents', innerArr0)
  outerArr.push([item0])

  const item1 = new Y.Map<unknown>()
  const innerArr1 = new Y.Array<unknown>()
  const frag1 = new Y.XmlFragment()
  innerArr1.push([frag1])
  item1.set('contents', innerArr1)
  outerArr.push([item1])

  ymap.set('items', outerArr)

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Nested-A' }],
        },
      ],
    },
    frag0,
  )
  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Nested-B' }],
        },
      ],
    },
    frag1,
  )

  const proxy = createYMapProxy<{
    items: { contents: RichText[] }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  proxy.items = [json.items[1], json.items[0]] as {
    contents: RichText[]
  }[]

  const node0 = yXmlFragmentToProseMirrorRootNode(frag0, pmSchema)
  const node1 = yXmlFragmentToProseMirrorRootNode(frag1, pmSchema)
  expect(node0.textContent).toBe('Nested-B')
  expect(node1.textContent).toBe('Nested-A')
})

test('should handle nested Y.Map merge inside mergeIntoYMap', () => {
  const ymap = doc.getMap('nested-ymap-merge')
  const outer = new Y.Map<unknown>()
  const inner = new Y.Map<unknown>()
  inner.set('value', 'old')
  outer.set('nested', inner)
  ymap.set('data', outer)

  createYMapProxy<{
    data: { nested: { value: string } }
  }>(ymap, config)

  const arr = new Y.Array<unknown>()
  const item = new Y.Map<unknown>()
  const nestedMap = new Y.Map<unknown>()
  nestedMap.set('value', 'original')
  item.set('config', nestedMap)
  arr.push([item])
  ymap.set('list', arr)

  const proxy2 = createYMapProxy<{
    list: { config: { value: string } }[]
  }>(ymap, config)

  proxy2.list = [{ config: { value: 'updated' } }]

  const resultItem = arr.get(0) as Y.Map<unknown>
  const resultNested = resultItem.get('config') as Y.Map<unknown>
  expect(resultNested.get('value')).toBe('updated')
})

test('should collect fragment IDs from nested Y.Array in collectFragmentIdsFromYjs', () => {
  const ymap = doc.getMap('nested-array-fragment-ids')
  const arr = new Y.Array<unknown>()

  const item0 = new Y.Map<unknown>()
  const tags0 = new Y.Array<unknown>()
  tags0.push(['red', 'blue'])
  const frag0 = new Y.XmlFragment()
  item0.set('tags', tags0)
  item0.set('content', frag0)
  arr.push([item0])

  const item1 = new Y.Map<unknown>()
  const tags1 = new Y.Array<unknown>()
  tags1.push(['green'])
  const frag1 = new Y.XmlFragment()
  item1.set('tags', tags1)
  item1.set('content', frag1)
  arr.push([item1])

  ymap.set('items', arr)

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Item-A' }],
        },
      ],
    },
    frag0,
  )
  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Item-B' }],
        },
      ],
    },
    frag1,
  )

  const proxy = createYMapProxy<{
    items: { tags: string[]; content: RichText }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  proxy.items = [json.items[1], json.items[0]] as {
    tags: string[]
    content: RichText
  }[]

  expect(tags0.get(0)).toBe('green')
  expect(tags1.get(0)).toBe('red')
  const node0 = yXmlFragmentToProseMirrorRootNode(frag0, pmSchema)
  const node1 = yXmlFragmentToProseMirrorRootNode(frag1, pmSchema)
  expect(node0.textContent).toBe('Item-B')
  expect(node1.textContent).toBe('Item-A')
})

test('should handle nested Y.Array merge inside mergeIntoYArray', () => {
  const ymap = doc.getMap('nested-yarray-merge')
  const outerArr = new Y.Array<unknown>()
  const innerArr = new Y.Array<unknown>()
  innerArr.push([1, 2, 3])
  outerArr.push([innerArr])
  ymap.set('matrix', outerArr)

  const proxy = createYMapProxy<{ matrix: number[][] }>(ymap, config)
  proxy.matrix = [[10, 20, 30]]

  const result = outerArr.get(0) as Y.Array<unknown>
  expect(result).toBe(innerArr)
  expect(result.get(0)).toBe(10)
  expect(result.get(1)).toBe(20)
  expect(result.get(2)).toBe(30)
})
