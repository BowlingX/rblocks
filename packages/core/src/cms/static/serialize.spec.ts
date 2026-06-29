import { describe, expect, it } from 'vitest'

import { NODE_TYPE_SYMBOL_REF } from '#cms'

import type { StaticDocument, StaticNode } from './types.js'

import { inlineSymbols } from './serialize.js'

function ref(id: string, symbolId: string): StaticNode {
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
})
