import { describe, expect, it } from 'vitest'

import type { OrphanedDocumentRow } from '#cms/restore'

import { buildOrphanTree } from './build-orphan-tree.js'

function row(nodeId: string, parentNodeId: string | null): OrphanedDocumentRow {
  return { nodeId, parentNodeId, lastKnownName: nodeId } as OrphanedDocumentRow
}

describe('buildOrphanTree', () => {
  it('keeps unrelated rows flat with no subRows', () => {
    const tree = buildOrphanTree([row('a', null), row('b', null)])
    expect(tree.map((n) => n.nodeId)).toEqual(['a', 'b'])
    expect(tree.every((n) => n.subRows === undefined)).toBe(true)
  })

  it('nests children under their parent and strips leaf subRows', () => {
    const tree = buildOrphanTree([
      row('parent', null),
      row('child-1', 'parent'),
      row('child-2', 'parent'),
    ])
    expect(tree).toHaveLength(1)
    const [parent] = tree
    expect(parent?.subRows?.map((n) => n.nodeId)).toEqual([
      'child-1',
      'child-2',
    ])
    expect(parent?.subRows?.every((n) => n.subRows === undefined)).toBe(true)
  })

  it('nests multiple levels deep', () => {
    const tree = buildOrphanTree([
      row('grandparent', null),
      row('parent', 'grandparent'),
      row('child', 'parent'),
    ])
    expect(tree).toHaveLength(1)
    const grandparent = tree[0]
    const parent = grandparent?.subRows?.[0]
    expect(parent?.nodeId).toBe('parent')
    expect(parent?.subRows?.[0]?.nodeId).toBe('child')
  })

  it('treats a child whose parent is not loaded as a root', () => {
    const tree = buildOrphanTree([row('child', 'missing-parent')])
    expect(tree.map((n) => n.nodeId)).toEqual(['child'])
    expect(tree[0]?.subRows).toBeUndefined()
  })

  it('does not nest a row under itself', () => {
    const tree = buildOrphanTree([row('self', 'self')])
    expect(tree.map((n) => n.nodeId)).toEqual(['self'])
    expect(tree[0]?.subRows).toBeUndefined()
  })

  it('keeps rows without a nodeId as roots', () => {
    const tree = buildOrphanTree([row('', null), row('a', null)])
    expect(tree).toHaveLength(2)
  })

  it('does not mutate the input rows', () => {
    const input = [row('parent', null), row('child', 'parent')]
    buildOrphanTree(input)
    expect('subRows' in input[0]!).toBe(false)
  })
})
