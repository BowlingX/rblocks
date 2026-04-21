import { expect, test } from 'vitest'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'

import {
  RICH_TEXT_PLACEHOLDER,
  RichText,
  createYMapProxy,
  isRichText,
} from '../proxy.js'
import { config, doc, pmSchema, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should NOT overwrite XmlFragment when assigning placeholder', () => {
  const ymap = doc.getMap('richtext-protect-placeholder')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  const proxy = createYMapProxy<{
    content: RichText | typeof RICH_TEXT_PLACEHOLDER
  }>(ymap, config)

  // Assign placeholder (from proxy.toJSON())
  proxy.content = RICH_TEXT_PLACEHOLDER

  // Fragment should be preserved
  expect(ymap.get('content')).toBe(fragment)
  expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment)
})

test('should NOT overwrite XmlFragment when assigning an object', () => {
  const ymap = doc.getMap('richtext-protect-object')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)

  const proxy = createYMapProxy<{ content: RichText | object }>(ymap, config)

  // Try to overwrite with an object (simulates JSON form data)
  proxy.content = { type: 'doc', content: [] }

  // Fragment should be preserved
  expect(ymap.get('content')).toBe(fragment)
  expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment)
})

test('should allow overwriting XmlFragment when assigning RichText', () => {
  const ymap = doc.getMap('richtext-allow-richtext')
  const originalFragment = new Y.XmlFragment()
  ymap.set('content', originalFragment)

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  // Assign a new RichText instance
  const newFragment = new Y.XmlFragment()
  proxy.content = new RichText(newFragment)

  // Should use the new fragment
  expect(ymap.get('content')).toBe(newFragment)
})

test('should preserve XmlFragment in batch form data assignment', () => {
  const ymap = doc.getMap('richtext-batch')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  ymap.set('title', 'Original Title')
  ymap.set('count', 0)

  // Use a looser type to simulate how FormTest assigns form data
  const proxy = createYMapProxy<Record<string, unknown>>(ymap, config)

  // Simulate form data batch assignment (like FormTest does)
  proxy['content'] = RICH_TEXT_PLACEHOLDER // Placeholder should preserve fragment
  proxy['title'] = 'New Title'
  proxy['count'] = 42

  // XmlFragment should be preserved
  expect(ymap.get('content')).toBe(fragment)
  expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment)

  // Other fields should be updated
  expect(ymap.get('title')).toBe('New Title')
  expect(ymap.get('count')).toBe(42)
})

test('should preserve XmlFragment when updating array item with object', () => {
  // This tests the pattern used in JSON Form when updating array items
  // that contain richtext fields - e.g., features[0].title where title is richtext
  const ymap = doc.getMap('array-richtext-preserve')
  const arr = new Y.Array<Y.Map<unknown>>()
  ymap.set('items', arr)

  // Create an item with an XmlFragment for richtext
  const itemMap = new Y.Map<unknown>()
  const fragment = new Y.XmlFragment()
  itemMap.set('title', fragment)
  itemMap.set('description', 'Some description')
  arr.push([itemMap])

  const proxy = createYMapProxy<{
    items: {
      title: RichText | typeof RICH_TEXT_PLACEHOLDER
      description: string
    }[]
  }>(ymap, config)

  // Simulate JSON form updating the item (sends placeholder for richtext)
  proxy.items[0] = {
    title: RICH_TEXT_PLACEHOLDER, // Placeholder preserves fragment
    description: 'Updated description',
  }

  // XmlFragment should be preserved
  const updatedItem = arr.get(0) as Y.Map<unknown>
  expect(updatedItem.get('title')).toBe(fragment)
  expect(updatedItem.get('title')).toBeInstanceOf(Y.XmlFragment)

  // Other fields should be updated
  expect(updatedItem.get('description')).toBe('Updated description')
})

test('should preserve nested XmlFragments when updating deep in array', () => {
  // Simulates features[0] = { icon: "...", title: (richtext), description: "..." }
  const ymap = doc.getMap('nested-array-richtext')
  const arr = new Y.Array<unknown>()
  ymap.set('features', arr)

  // Create feature item with richtext title
  const featureMap = new Y.Map<unknown>()
  const titleFragment = new Y.XmlFragment()
  featureMap.set('icon', 'star')
  featureMap.set('title', titleFragment)
  featureMap.set('description', 'Original description')
  arr.push([featureMap])

  const proxy = createYMapProxy<{
    features: {
      icon: string
      title: RichText | typeof RICH_TEXT_PLACEHOLDER
      description: string
    }[]
  }>(ymap, config)

  // Verify initial state
  expect(proxy.features[0]!.icon).toBe('star')

  // Update via JSON (simulating form change with placeholder)
  proxy.features[0] = {
    icon: 'heart', // Update this
    title: RICH_TEXT_PLACEHOLDER, // Placeholder preserves fragment
    description: 'Updated description', // Update this
  }

  // Verify XmlFragment preserved
  const updatedFeature = arr.get(0) as Y.Map<unknown>
  expect(updatedFeature.get('title')).toBe(titleFragment)
  expect(updatedFeature.get('title')).toBeInstanceOf(Y.XmlFragment)

  // Verify other fields updated
  expect(updatedFeature.get('icon')).toBe('heart')
  expect(updatedFeature.get('description')).toBe('Updated description')

  // Verify via proxy
  expect(isRichText(proxy.features[0].title)).toBe(true)
  expect(proxy.features[0].icon).toBe('heart')
})

test('should preserve XmlFragments when items are updated in form', () => {
  // When items are updated, form sends placeholder for richtext fields
  const ymap = doc.getMap('reorder-richtext')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  // Create two items with XmlFragments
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

  const proxy = createYMapProxy<{
    items: {
      name: string
      content: RichText | typeof RICH_TEXT_PLACEHOLDER
    }[]
  }>(ymap, config)

  // Update each item individually (simulating incremental form updates)
  proxy.items[0] = {
    name: 'First Updated',
    content: RICH_TEXT_PLACEHOLDER,
  }
  proxy.items[1] = {
    name: 'Second Updated',
    content: RICH_TEXT_PLACEHOLDER,
  }

  // Both fragments should be preserved
  const updatedItem0 = arr.get(0) as Y.Map<unknown>
  const updatedItem1 = arr.get(1) as Y.Map<unknown>

  expect(updatedItem0.get('content')).toBe(fragment0)
  expect(updatedItem1.get('content')).toBe(fragment1)
  expect(updatedItem0.get('name')).toBe('First Updated')
  expect(updatedItem1.get('name')).toBe('Second Updated')
})

test('should update XmlFragment content when reordered with actual ProseMirror JSON', () => {
  const ymap = doc.getMap('reorder-richtext-detect')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  // Create two items with XmlFragments containing distinct content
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

  // Populate fragments with content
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
    items: { name: string; content: RichText | Record<string, unknown> }[]
  }>(ymap, config)

  // Simulate reorderWithFragments: serialize + reorder + write back
  // This sends actual ProseMirror JSON content, so fragments get updated
  proxy.items = [
    {
      name: 'Second',
      content: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'World' }] },
        ],
      },
    },
    {
      name: 'First',
      content: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
        ],
      },
    },
  ]

  // Verify non-fragment data moved
  const updated0 = arr.get(0) as Y.Map<unknown>
  const updated1 = arr.get(1) as Y.Map<unknown>
  expect(updated0.get('name')).toBe('Second')
  expect(updated1.get('name')).toBe('First')

  // Fragments are same objects but content was updated
  expect(updated0.get('content')).toBe(fragment0)
  expect(updated1.get('content')).toBe(fragment1)
  const node0 = yXmlFragmentToProseMirrorRootNode(fragment0, pmSchema)
  expect(node0.textContent).toBe('World')
  const node1 = yXmlFragmentToProseMirrorRootNode(fragment1, pmSchema)
  expect(node1.textContent).toBe('Hello')
})
