import { expect, test } from 'vitest'
import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror'
import * as Y from 'yjs'

import { type RichText, createYMapProxy } from '../proxy/index.js'
import {
  config,
  doc,
  expectFragmentTexts,
  expectItemFragment,
  pmSchema,
  populateFragment,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('should reorder XmlFragment content via placeholder ref IDs', () => {
  const { arr, fragments, proxy, json, refs } = setupItemsProxy(
    'reorder-via-refs',
    [
      { name: 'First', text: 'Hello' },
      { name: 'Second', text: 'World' },
    ],
  )
  expect(refs[0]).not.toBe(refs[1])

  proxy.items = [json.items[1], json.items[0]] as {
    name: string
    content: RichText
  }[]

  expectItemFragment(arr, 0, {
    name: 'Second',
    fragment: fragments[0]!,
    text: 'World',
  })
  expectItemFragment(arr, 1, {
    name: 'First',
    fragment: fragments[1]!,
    text: 'Hello',
  })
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
    populateFragment(fragment, text)
  }

  const proxy = createYMapProxy<{
    items: { content: RichText }[]
  }>(ymap, config)

  expectFragmentTexts(fragments, ['Alpha', 'Beta', 'Gamma'])

  // Step 1: swap items 0 and 1 → [Beta, Alpha, Gamma]
  const json1 = proxy.toJSON()
  const step1Value = [json1.items[1], json1.items[0], json1.items[2]]
  proxy.items = step1Value as { content: RichText }[]

  expectFragmentTexts(fragments, ['Beta', 'Alpha', 'Gamma'])

  // Step 2: swap back using the form's internal state (step1Value),
  // NOT proxy.toJSON(). RJSF keeps its own formData from the previous
  // onChange, so the swap-back reverses step1Value's order.
  // This produces refs matching the current physical positions,
  // which the proxy must still recognize as a content swap.
  const step2Value = [step1Value[1], step1Value[0], step1Value[2]]
  proxy.items = step2Value as { content: RichText }[]

  expectFragmentTexts(fragments, ['Alpha', 'Beta', 'Gamma'])
})

test('should reorder via refs and add new ProseMirror JSON item in one operation', () => {
  const { arr, fragments, proxy, json } = setupItemsProxy(
    'reorder-and-add-new',
    [
      { name: 'First', text: 'Hello' },
      { name: 'Second', text: 'World' },
    ],
  )
  const fragment0 = fragments[0]!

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

  const updatedArr = arr
  expect(updatedArr.length).toBe(3)

  expectItemFragment(updatedArr, 0, {
    name: 'Second',
    fragment: fragment0,
    text: 'World',
  })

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
