import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { NODE_TYPE_SYMBOL_REF } from '#cms'

import type { StaticDocument, StaticNode } from './types.js'

import { testRegistry } from '../__tests__/fixtures.js'
import { createPageDocument } from '../document.js'
import { inlineSymbols, serializeDocument, serializeNode } from './serialize.js'

function ref(id: string, symbolId: string) {
  return { id, type: NODE_TYPE_SYMBOL_REF, props: {}, symbolId, children: [] }
}

function chainDepth(node: StaticNode | undefined) {
  let depth = 0
  let current = node
  while (current) {
    depth++
    current = current.children[0]
  }
  return depth
}

describe('inlineSymbols', () => {
  it('inlines a referenced symbol body', () => {
    const map = new Map<string, StaticDocument>([
      ['A', { root: [{ id: 'leaf', type: 'text', props: {}, children: [] }] }],
    ])

    const result = inlineSymbols([ref('r', 'A')], map)

    expect(result[0]!.children[0]!.type).toBe('text')
  })

  it('bounds a symbol cycle instead of recursing infinitely', () => {
    const map = new Map<string, StaticDocument>([
      ['A', { root: [ref('ra', 'B')] }],
      ['B', { root: [ref('rb', 'A')] }],
    ])

    const result = inlineSymbols([ref('root-a', 'A')], map)

    expect(result).toHaveLength(1)
    expect(chainDepth(result[0])).toBeLessThan(10)
  })

  it('refuses a page whose symbols expand past the node budget', () => {
    const fanOut = (id: string, next: string | null) =>
      Array.from({ length: 10 }, (_, i) =>
        next
          ? ref(`${id}-${i}`, next)
          : { id: `${id}-${i}`, type: 'text', props: {}, children: [] },
      )
    const map = new Map<string, StaticDocument>(
      ['S1', 'S2', 'S3', 'S4', 'S5'].map((id, i, ids) => [
        id,
        { root: fanOut(id, ids[i + 1] ?? null) },
      ]),
    )

    expect(() => inlineSymbols([ref('root', 'S1')], map)).toThrow(/more than/u)
  })

  it('refuses a page whose symbols copy more props than the byte budget', () => {
    const large = { text: 'x'.repeat(1024 * 1024) }
    const map = new Map<string, StaticDocument>([
      [
        'big',
        { root: [{ id: 'leaf', type: 'text', props: large, children: [] }] },
      ],
      [
        'many',
        { root: Array.from({ length: 20 }, (_, i) => ref(`r${i}`, 'big')) },
      ],
    ])

    expect(() => inlineSymbols([ref('root', 'many')], map)).toThrow(/bytes/u)
  })
})

describe('serializeNode', () => {
  it('nests one node as the document read does, and misses an unknown id', () => {
    const doc = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
    })
    const stack = doc.addNode('root', 'stack', { gap: 4 })
    const slot = `${stack}:children`
    doc.addNode(slot, 'text', { content: 'inner' })
    const [whole] = serializeDocument(doc).root

    expect(serializeNode(doc, stack)).toEqual(whole)
    expect(serializeNode(doc, slot)).toEqual(whole!.children[0])
    expect(serializeNode(doc, 'node-gone')).toBeNull()
  })
})
