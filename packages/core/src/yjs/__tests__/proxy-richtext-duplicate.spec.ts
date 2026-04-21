import { expect, test } from 'vitest'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'

import { type RichText, createYMapProxy, getPlaceholderRef } from '../proxy.js'
import { config, doc, pmSchema, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should duplicate array item via same ref (copy)', () => {
  const ymap = doc.getMap('duplicate-item')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item0 = new Y.Map<unknown>()
  const fragment0 = new Y.XmlFragment()
  item0.set('name', 'Original')
  item0.set('content', fragment0)
  arr.push([item0])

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

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  const ref0 = getPlaceholderRef(json.items[0]!.content)
  expect(ref0).toBeTypeOf('string')

  // Duplicate: same ref appears at both index 0 and index 1
  proxy.items = [json.items[0], { ...json.items[0], name: 'Copy' }] as {
    name: string
    content: RichText
  }[]

  const updatedArr = ymap.get('items') as Y.Array<unknown>
  expect(updatedArr.length).toBe(2)

  const u0 = updatedArr.get(0) as Y.Map<unknown>
  expect(u0.get('name')).toBe('Original')
  const f0 = u0.get('content') as Y.XmlFragment
  expect(f0).toBe(fragment0)
  const n0 = yXmlFragmentToProseMirrorRootNode(f0, pmSchema)
  expect(n0.textContent).toBe('Hello')

  const u1 = updatedArr.get(1) as Y.Map<unknown>
  expect(u1.get('name')).toBe('Copy')
  const f1 = u1.get('content') as Y.XmlFragment
  expect(f1).not.toBe(fragment0)
  const n1 = yXmlFragmentToProseMirrorRootNode(f1, pmSchema)
  expect(n1.textContent).toBe('Hello')
})

test('should not clone fragments when array items are updated without reordering', () => {
  const ymap = doc.getMap('no-reorder')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const fragments: Y.XmlFragment[] = []
  for (let i = 0; i < 3; i++) {
    const item = new Y.Map<unknown>()
    const fragment = new Y.XmlFragment()
    item.set('name', `Item ${i}`)
    item.set('content', fragment)
    arr.push([item])
    fragments.push(fragment)

    prosemirrorJSONToYXmlFragment(
      pmSchema,
      {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: `Content ${i}` }],
          },
        ],
      },
      fragment,
    )
  }

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  const fragmentChanges: unknown[][] = []
  for (const fragment of fragments) {
    const events: unknown[] = []
    fragmentChanges.push(events)
    fragment.observeDeep((e) => events.push(...e))
  }

  const json = proxy.toJSON()
  proxy.items = [
    { ...json.items[0], name: 'Updated 0' },
    { ...json.items[1], name: 'Updated 1' },
    { ...json.items[2], name: 'Updated 2' },
  ] as { name: string; content: RichText }[]

  for (let i = 0; i < 3; i++) {
    const item = arr.get(i) as Y.Map<unknown>
    expect(item.get('content')).toBe(fragments[i])
    expect(item.get('name')).toBe(`Updated ${i}`)
    const node = yXmlFragmentToProseMirrorRootNode(fragments[i]!, pmSchema)
    expect(node.textContent).toBe(`Content ${i}`)
  }

  for (let i = 0; i < 3; i++) {
    expect(fragmentChanges[i]).toEqual([])
  }
})

test('should create multiple clones from same ref when array grows with duplicates', () => {
  const ymap = doc.getMap('multi-clone')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item0 = new Y.Map<unknown>()
  const fragment0 = new Y.XmlFragment()
  item0.set('name', 'Original')
  item0.set('content', fragment0)
  arr.push([item0])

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

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  const ref0 = getPlaceholderRef(json.items[0]!.content)
  expect(ref0).toBeTypeOf('string')

  proxy.items = [
    json.items[0],
    { ...json.items[0], name: 'Clone A' },
    { ...json.items[0], name: 'Clone B' },
    { ...json.items[0], name: 'Clone C' },
  ] as { name: string; content: RichText }[]

  const updatedArr = ymap.get('items') as Y.Array<unknown>
  expect(updatedArr.length).toBe(4)

  for (let i = 0; i < 4; i++) {
    const item = updatedArr.get(i) as Y.Map<unknown>
    const frag = item.get('content') as Y.XmlFragment
    const node = yXmlFragmentToProseMirrorRootNode(frag, pmSchema)
    expect(node.textContent).toBe('Hello')
  }

  const u0 = updatedArr.get(0) as Y.Map<unknown>
  expect(u0.get('name')).toBe('Original')
  expect(u0.get('content')).toBe(fragment0)

  const names = [1, 2, 3].map((i) =>
    (updatedArr.get(i) as Y.Map<unknown>).get('name'),
  )
  expect(names).toEqual(['Clone A', 'Clone B', 'Clone C'])
})
