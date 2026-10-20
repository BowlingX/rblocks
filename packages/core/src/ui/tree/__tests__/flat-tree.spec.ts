import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import type { TreeDataSource, TreeNode } from '../tree-data-source.js'

import { buildFlatTree, useFlatTree } from '../use-flat-tree.js'
import {
  type TestDocument,
  createTestDataSource,
  createTestDocument,
  createTestTree,
  getNodeLabel,
} from './test-utils.js'

describe('buildFlatTree', () => {
  let doc: TestDocument
  let dataSource: TreeDataSource<TreeNode>

  beforeEach(() => {
    doc = createTestDocument()
    createTestTree(doc)
    dataSource = createTestDataSource(doc)
  })

  describe('basic flattening', () => {
    it('should flatten only root children when nothing is expanded', () => {
      const result = buildFlatTree(dataSource, new Set(), '', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      expect(result.nodes).toHaveLength(3)
      expect(result.nodes.map((n) => n.id)).toEqual([
        'node-1',
        'node-2',
        'node-3',
      ])
    })

    it('should set correct depth for root children', () => {
      const result = buildFlatTree(dataSource, new Set(), '', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      for (const node of result.nodes) {
        expect(node.depth).toBe(0)
      }
    })

    it('should correctly identify nodes with children', () => {
      const result = buildFlatTree(dataSource, new Set(), '', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      const node1 = result.nodes.find((n) => n.id === 'node-1')
      const node2 = result.nodes.find((n) => n.id === 'node-2')
      const node3 = result.nodes.find((n) => n.id === 'node-3')

      expect(node1?.hasChildren).toBe(true)
      expect(node2?.hasChildren).toBe(true)
      expect(node3?.hasChildren).toBe(false)
    })

    it('should set correct sibling count and index', () => {
      const result = buildFlatTree(dataSource, new Set(), '', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      for (const node of result.nodes) {
        expect(node.siblingCount).toBe(3)
      }

      expect(result.nodes[0]!.index).toBe(0)
      expect(result.nodes[1]!.index).toBe(1)
      expect(result.nodes[2]!.index).toBe(2)
    })

    it('should set parentId to null for root children', () => {
      const result = buildFlatTree(dataSource, new Set(), '', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      for (const node of result.nodes) {
        expect(node.parentId).toBeNull()
      }
    })
  })

  describe('expansion', () => {
    it('should include children when node is expanded', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(['node-1']),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      expect(result.nodes.map((n) => n.id)).toEqual([
        'node-1',
        'node-1-1',
        'node-1-2',
        'node-2',
        'node-3',
      ])
    })

    it('should set correct depth for nested children', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(['node-1']),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      const node11 = result.nodes.find((n) => n.id === 'node-1-1')
      const node12 = result.nodes.find((n) => n.id === 'node-1-2')

      expect(node11?.depth).toBe(1)
      expect(node12?.depth).toBe(1)
    })

    it('should set correct parentId for nested children', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(['node-1']),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      const node11 = result.nodes.find((n) => n.id === 'node-1-1')
      const node12 = result.nodes.find((n) => n.id === 'node-1-2')

      expect(node11?.parentId).toBe('node-1')
      expect(node12?.parentId).toBe('node-1')
    })

    it('should support deeply nested expansion', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(['node-2', 'node-2-1']),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      expect(result.nodes.map((n) => n.id)).toEqual([
        'node-1',
        'node-2',
        'node-2-1',
        'node-2-1-1',
        'node-3',
      ])

      const deepNode = result.nodes.find((n) => n.id === 'node-2-1-1')
      expect(deepNode?.depth).toBe(2)
      expect(deepNode?.parentId).toBe('node-2-1')
    })

    it('should mark expanded nodes as isExpanded', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(['node-1']),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      const node1 = result.nodes.find((n) => n.id === 'node-1')
      const node2 = result.nodes.find((n) => n.id === 'node-2')

      expect(node1?.isExpanded).toBe(true)
      expect(node2?.isExpanded).toBe(false)
    })

    it('should expand all when all nodes in expandedIds', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(['node-1', 'node-2', 'node-2-1']),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      expect(result.nodes).toHaveLength(7)
    })
  })

  describe('nodeIndex', () => {
    it('should create correct index mapping', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(['node-1']),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      expect(result.nodeIndex.get('node-1')).toBe(0)
      expect(result.nodeIndex.get('node-1-1')).toBe(1)
      expect(result.nodeIndex.get('node-1-2')).toBe(2)
      expect(result.nodeIndex.get('node-2')).toBe(3)
      expect(result.nodeIndex.get('node-3')).toBe(4)
    })

    it('should not include collapsed node children in index', () => {
      const result = buildFlatTree(dataSource, new Set(), '', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      expect(result.nodeIndex.has('node-1-1')).toBe(false)
      expect(result.nodeIndex.has('node-1-2')).toBe(false)
    })
  })

  describe('filtering', () => {
    it('should filter nodes by label', () => {
      const result = buildFlatTree(dataSource, new Set(), 'A1', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      // Should show node-1 (ancestor) and node-1-1 (match)
      expect(result.nodes.map((n) => n.id)).toContain('node-1')
      expect(result.nodes.map((n) => n.id)).toContain('node-1-1')
    })

    it('should auto-expand ancestors of matching nodes', () => {
      const result = buildFlatTree(dataSource, new Set(), 'A1', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      expect(result.filterExpandedIds.has('node-1')).toBe(true)
    })

    it('should mark matching nodes with matchesFilter', () => {
      const result = buildFlatTree(dataSource, new Set(), 'A1', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      const matchingNode = result.nodes.find((n) => n.id === 'node-1-1')
      const ancestorNode = result.nodes.find((n) => n.id === 'node-1')

      expect(matchingNode?.matchesFilter).toBe(true)
      expect(ancestorNode?.matchesFilter).toBe(false)
    })

    it('should be case-insensitive', () => {
      const result = buildFlatTree(dataSource, new Set(), 'a1', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      expect(result.nodes.map((n) => n.id)).toContain('node-1-1')
    })

    it('should trim whitespace from filter', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(),
        '  A1  ',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      expect(result.nodes.map((n) => n.id)).toContain('node-1-1')
    })

    it('should hide non-matching nodes without matching descendants', () => {
      const result = buildFlatTree(dataSource, new Set(), 'A', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      // node-3 has label "C" which doesn't contain "A"
      expect(result.nodes.map((n) => n.id)).not.toContain('node-3')
    })

    it('should show all nodes when filter is empty', () => {
      const resultEmpty = buildFlatTree(
        dataSource,
        new Set(),
        '',
        'root',
        (id) => getNodeLabel(doc, id),
      )
      const resultWhitespace = buildFlatTree(
        dataSource,
        new Set(),
        '   ',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      expect(resultEmpty.nodes).toHaveLength(3)
      expect(resultWhitespace.nodes).toHaveLength(3)
    })

    it('should return empty when no matches', () => {
      const result = buildFlatTree(dataSource, new Set(), 'xyz', 'root', (id) =>
        getNodeLabel(doc, id),
      )

      expect(result.nodes).toHaveLength(0)
    })

    it('should handle deeply nested matching nodes', () => {
      const result = buildFlatTree(
        dataSource,
        new Set(),
        'B1-deep',
        'root',
        (id) => getNodeLabel(doc, id),
      )

      // Should expand all ancestors
      expect(result.filterExpandedIds.has('node-2')).toBe(true)
      expect(result.filterExpandedIds.has('node-2-1')).toBe(true)
      expect(result.nodes.map((n) => n.id)).toContain('node-2-1-1')
    })
  })

  describe('empty tree', () => {
    it('should handle empty tree gracefully', () => {
      const emptyDoc = createTestDocument()
      const emptyDataSource = createTestDataSource(emptyDoc)
      const result = buildFlatTree(
        emptyDataSource,
        new Set(),
        '',
        'root',
        (id) => getNodeLabel(emptyDoc, id),
      )

      expect(result.nodes).toHaveLength(0)
      expect(result.nodeIndex.size).toBe(0)
    })
  })
})

describe('useFlatTree', () => {
  it('shows a change made between render and subscribe', () => {
    const doc = createTestDocument()
    const source = createTestDataSource(doc)
    const late: TreeDataSource<TreeNode> = {
      ...source,
      subscribe(callback) {
        doc.addNode('root', 'Text')
        return source.subscribe!(callback)
      },
    }
    const { result } = renderHook(() =>
      useFlatTree(late, {
        expandedIds: new Set(),
        filterText: '',
        getNodeLabel: (id) => id,
      }),
    )
    expect(result.current.nodes).toHaveLength(1)
  })
})
