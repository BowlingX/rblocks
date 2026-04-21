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
} from '../proxy.js'
import { config, doc, pmSchema, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should reorder XmlFragment content via placeholder ref IDs', () => {
  const ymap = doc.getMap('reorder-via-refs')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item0 = new Y.Map<unknown>()
  const fragment0 = new Y.XmlFragment()
  item0.set('name', 'First')
  item0.set('content', fragment0)
  arr.push([item0])

  const item1 = new Y.Map<unknown>()
  const fragment1 = new Y.XmlFragment()
  item1.set('name', 'Second')
  item1.set('content', fragment1)
  arr.push([item1])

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

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  // Serialize to JSON — placeholders carry stable ref IDs
  const json = proxy.toJSON()
  const ref0 = getPlaceholderRef(json.items[0]!.content)
  const ref1 = getPlaceholderRef(json.items[1]!.content)
  expect(ref0).toBeTypeOf('string')
  expect(ref1).toBeTypeOf('string')
  expect(ref0).not.toBe(ref1)

  // Swap items and write back — refs tell the merge which fragment to clone from
  const reordered = [json.items[1], json.items[0]]
  proxy.items = reordered as { name: string; content: RichText }[]

  const updated0 = arr.get(0) as Y.Map<unknown>
  const updated1 = arr.get(1) as Y.Map<unknown>
  expect(updated0.get('name')).toBe('Second')
  expect(updated1.get('name')).toBe('First')

  // Fragment objects are preserved but content is swapped via refs
  expect(updated0.get('content')).toBe(fragment0)
  expect(updated1.get('content')).toBe(fragment1)
  const node0 = yXmlFragmentToProseMirrorRootNode(fragment0, pmSchema)
  expect(node0.textContent).toBe('World')
  const node1 = yXmlFragmentToProseMirrorRootNode(fragment1, pmSchema)
  expect(node1.textContent).toBe('Hello')
})

test('should swap back array items that only contain richtext fields', () => {
  const ymap = doc.getMap('swap-back-richtext-only')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const fragments: Y.XmlFragment[] = []
  const texts = ['Alpha', 'Beta', 'Gamma']

  for (const text of texts) {
    const item = new Y.Map<unknown>()
    const fragment = new Y.XmlFragment()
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
            content: [{ type: 'text', text }],
          },
        ],
      },
      fragment,
    )
  }

  const proxy = createYMapProxy<{
    items: { content: RichText }[]
  }>(ymap, config)

  const textOf = (f: Y.XmlFragment) =>
    yXmlFragmentToProseMirrorRootNode(f, pmSchema).textContent

  expect(textOf(fragments[0]!)).toBe('Alpha')
  expect(textOf(fragments[1]!)).toBe('Beta')
  expect(textOf(fragments[2]!)).toBe('Gamma')

  // Step 1: swap items 0 and 1 → [Beta, Alpha, Gamma]
  const json1 = proxy.toJSON()
  const step1Value = [json1.items[1], json1.items[0], json1.items[2]]
  proxy.items = step1Value as { content: RichText }[]

  expect(textOf(fragments[0]!)).toBe('Beta')
  expect(textOf(fragments[1]!)).toBe('Alpha')
  expect(textOf(fragments[2]!)).toBe('Gamma')

  // Step 2: swap back using the form's internal state (step1Value),
  // NOT proxy.toJSON(). RJSF keeps its own formData from the previous
  // onChange, so the swap-back reverses step1Value's order.
  // This produces refs matching the current physical positions,
  // which the proxy must still recognize as a content swap.
  const step2Value = [step1Value[1], step1Value[0], step1Value[2]]
  proxy.items = step2Value as { content: RichText }[]

  expect(textOf(fragments[0]!)).toBe('Alpha')
  expect(textOf(fragments[1]!)).toBe('Beta')
  expect(textOf(fragments[2]!)).toBe('Gamma')
})

test('should reorder via refs and add new ProseMirror JSON item in one operation', () => {
  const ymap = doc.getMap('reorder-and-add-new')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item0 = new Y.Map<unknown>()
  const fragment0 = new Y.XmlFragment()
  item0.set('name', 'First')
  item0.set('content', fragment0)
  arr.push([item0])

  const item1 = new Y.Map<unknown>()
  const fragment1 = new Y.XmlFragment()
  item1.set('name', 'Second')
  item1.set('content', fragment1)
  arr.push([item1])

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

  const proxy = createYMapProxy<{
    items: {
      name: string
      content:
        | RichText
        | typeof RICH_TEXT_PLACEHOLDER
        | { type: string; content: unknown[] }
    }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  const ref0 = getPlaceholderRef(json.items[0]!.content)
  const ref1 = getPlaceholderRef(json.items[1]!.content)
  expect(ref0).toBeTypeOf('string')
  expect(ref1).toBeTypeOf('string')

  // Reorder (swap) + add a brand-new item with ProseMirror JSON content
  proxy.items = [
    json.items[1], // was Second → moves to index 0
    {
      name: 'Brand New',
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'New Content' }],
          },
        ],
      },
    },
    json.items[0], // was First → moves to index 2
  ] as { name: string; content: RichText }[]

  const updatedArr = ymap.get('items') as Y.Array<unknown>
  expect(updatedArr.length).toBe(3)

  // Index 0: was "Second" — fragment0 should have "World" content (cloned from fragment1's ref)
  const u0 = updatedArr.get(0) as Y.Map<unknown>
  expect(u0.get('name')).toBe('Second')
  const f0 = u0.get('content') as Y.XmlFragment
  expect(f0).toBe(fragment0)
  const n0 = yXmlFragmentToProseMirrorRootNode(f0, pmSchema)
  expect(n0.textContent).toBe('World')

  // Index 1: brand-new item — should have a new XmlFragment with "New Content"
  const u1 = updatedArr.get(1) as Y.Map<unknown>
  expect(u1.get('name')).toBe('Brand New')
  const f1Content = u1.get('content')
  expect(f1Content).toBeInstanceOf(Y.XmlFragment)
  const newNode = yXmlFragmentToProseMirrorRootNode(
    f1Content as Y.XmlFragment,
    pmSchema,
  )
  expect(newNode.textContent).toBe('New Content')

  // Index 2: was "First" — fragment1 should have "Hello" content (cloned from fragment0's ref)
  const u2 = updatedArr.get(2) as Y.Map<unknown>
  expect(u2.get('name')).toBe('First')
  // This is a new item (array grew), so it gets a fresh Y.Map + fragment
  const f2 = u2.get('content') as Y.XmlFragment
  const n2 = yXmlFragmentToProseMirrorRootNode(f2, pmSchema)
  expect(n2.textContent).toBe('Hello')
})
