import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { RichText, createYMapProxy, isRichText } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should convert ProseMirror JSONContent to XmlFragment when setting', () => {
  const ymap = doc.getMap('prosemirror-convert')

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  // Set ProseMirror JSONContent - should be converted to XmlFragment
  proxy.content = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Hello from ProseMirror' }],
      },
    ],
  } as unknown as RichText

  // Should be stored as XmlFragment
  const stored = ymap.get('content')
  expect(stored).toBeInstanceOf(Y.XmlFragment)

  // Reading it back should return a RichText wrapper
  expect(isRichText(proxy.content)).toBe(true)

  // Content should be preserved
  expect(proxy.content.toString()).toContain('Hello from ProseMirror')
})

test('should convert ProseMirror JSONContent without producing warnings', () => {
  // This test verifies that converting ProseMirror JSON to XmlFragment
  // does not produce "Invalid access: Add Yjs type to a document before reading data"
  // warning. This happens when the fragment is populated before integration.
  const ymap = doc.getMap('prosemirror-no-warning')

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

  // Capture console.warn to detect Yjs warnings
  const originalWarn = console.warn
  const warnings: string[] = []
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '))
  }

  try {
    // Set ProseMirror JSONContent - should convert without warnings
    proxy.content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Test content' }],
        },
      ],
    } as unknown as RichText

    // Verify no warnings were emitted
    const yjsWarnings = warnings.filter((w) =>
      w.includes('Add Yjs type to a document before reading data'),
    )
    expect(yjsWarnings).toEqual([])

    // Verify content was stored correctly
    const stored = ymap.get('content')
    expect(stored).toBeInstanceOf(Y.XmlFragment)
    expect(isRichText(proxy.content)).toBe(true)
    expect(proxy.content.toString()).toContain('Test content')
  } finally {
    console.warn = originalWarn
  }
})

test('should convert nested ProseMirror JSONContent in arrays without warnings', () => {
  // Test nested richtext fields in arrays (e.g., features[0].title)
  const ymap = doc.getMap('prosemirror-nested-array')

  const proxy = createYMapProxy<{
    features: { title: RichText; description: string }[]
  }>(ymap, config)

  // Capture console.warn
  const originalWarn = console.warn
  const warnings: string[] = []
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '))
  }

  try {
    // Set array with ProseMirror JSON in title fields
    proxy.features = [
      {
        title: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Feature 1' }],
            },
          ],
        } as unknown as RichText,
        description: 'First feature',
      },
      {
        title: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Feature 2' }],
            },
          ],
        } as unknown as RichText,
        description: 'Second feature',
      },
    ]

    // Verify no Yjs warnings
    const yjsWarnings = warnings.filter((w) =>
      w.includes('Add Yjs type to a document before reading data'),
    )
    expect(yjsWarnings).toEqual([])

    // Verify content was stored correctly
    expect(proxy.features.length).toBe(2)
    expect(isRichText(proxy.features[0]!.title)).toBe(true)
    expect(proxy.features[0]!.title.toString()).toContain('Feature 1')
    expect(proxy.features[1]!.title.toString()).toContain('Feature 2')
  } finally {
    console.warn = originalWarn
  }
})
