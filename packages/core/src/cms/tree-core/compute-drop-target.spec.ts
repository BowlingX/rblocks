import { describe, expect, it } from 'vitest'

import type { DocumentTreeRowFragment as DocumentTreeRow } from '#gql/graphql.js'

import { computeDropTarget } from './compute-drop-target.js'

type RowSeed = Partial<DocumentTreeRow> &
  Pick<DocumentTreeRow, 'rowId' | 'orderIndex'> & {
    parentId?: string | null
  }

function makeRow(seed: RowSeed): DocumentTreeRow {
  return {
    __typename: 'PageNode',
    parentId: null,
    slug: seed.rowId,
    slugPath: seed.rowId,
    sortPath: seed.orderIndex,
    name: seed.rowId,
    nodeType: 'document',
    type: null,
    documentId: null,
    ...seed,
  } as DocumentTreeRow
}

function makeRows(seeds: RowSeed[]): DocumentTreeRow[] {
  return seeds.map(makeRow)
}

describe('computeDropTarget', () => {
  describe('distinct sibling keys (normal case)', () => {
    const nodes = makeRows([
      { rowId: 'A', orderIndex: 'a0' },
      { rowId: 'B', orderIndex: 'a1' },
      { rowId: 'C', orderIndex: 'a2' },
    ])

    it('places a node dropped after a target between the target and its next sibling', () => {
      const { parentId, orderIndex } = computeDropTarget(nodes, {
        draggedId: 'C',
        targetId: 'A',
        position: 'after',
      })
      expect(parentId).toBeNull()
      expect(orderIndex > 'a0' && orderIndex < 'a1').toBe(true)
    })

    it('places a node dropped before a target between the prior sibling and the target', () => {
      const { orderIndex } = computeDropTarget(nodes, {
        draggedId: 'A',
        targetId: 'C',
        position: 'before',
      })
      expect(orderIndex > 'a1' && orderIndex < 'a2').toBe(true)
    })

    it('appends a node dropped inside a target as the last child', () => {
      const { parentId, orderIndex } = computeDropTarget(nodes, {
        draggedId: 'C',
        targetId: 'A',
        position: 'inside',
      })
      expect(parentId).toBe('A')
      expect(orderIndex).toBe('a0')
    })
  })

  describe('duplicate sibling keys (legacy / pre-fix data)', () => {
    const nodes = makeRows([
      { rowId: 'A', parentId: null, orderIndex: 'a0' },
      { rowId: 'B', parentId: null, orderIndex: 'a0' },
      { rowId: 'C', parentId: 'B', orderIndex: 'a0' },
      { rowId: 'D', parentId: null, orderIndex: 'a0' },
    ])

    it('does not throw when dropping after a target whose key is shared by a sibling', () => {
      expect(() =>
        computeDropTarget(nodes, {
          draggedId: 'B',
          targetId: 'A',
          position: 'after',
        }),
      ).not.toThrow()
    })

    it('does not throw when dropping before a target whose key is shared by a sibling', () => {
      expect(() =>
        computeDropTarget(nodes, {
          draggedId: 'B',
          targetId: 'A',
          position: 'before',
        }),
      ).not.toThrow()
    })

    it('returns a usable order index in the target parent for a duplicate-key drop', () => {
      const { parentId, orderIndex } = computeDropTarget(nodes, {
        draggedId: 'B',
        targetId: 'A',
        position: 'after',
      })
      expect(parentId).toBeNull()
      expect(typeof orderIndex).toBe('string')
      expect(orderIndex.length).toBeGreaterThan(0)
    })
  })
})
