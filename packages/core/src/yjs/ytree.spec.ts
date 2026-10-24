import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { deepObserverCount } from './__tests__/observers.js'
import { Ytree } from './ytree.js'

type NodeValue = { name: string } | null

function createDocPair() {
  const doc1 = new Y.Doc()
  const doc2 = new Y.Doc()

  const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>
  const values2 = doc2.getMap('values') as Y.Map<NodeValue>

  const tree1 = new Ytree<{ name: string }>(
    doc1.getMap('structure') as Y.Map<Y.Map<string>>,
    doc1.getMap('values') as Y.Map<NodeValue>,
  )

  return { doc1, doc2, structure2, values2, tree1 }
}

describe('YTree', () => {
  let ydoc: Y.Doc
  let tree: Ytree<{ name: string }>

  beforeEach(() => {
    ydoc = new Y.Doc()
    const structure = ydoc.getMap('structure') as Y.Map<Y.Map<string>>
    const values = ydoc.getMap('values') as Y.Map<{ name: string } | null>
    tree = new Ytree<{ name: string }>(structure, values)
  })

  afterEach(() => {
    ydoc.destroy()
  })

  describe('initialization', () => {
    it('should create root node on initialization', () => {
      expect(tree.hasNode('root')).toBe(true)
      expect(tree.getRootId()).toBe('root')
    })

    it('should allow custom root id', () => {
      const customStructure = ydoc.getMap('customStructure') as Y.Map<
        Y.Map<string>
      >
      const customValues = ydoc.getMap('customValues') as Y.Map<{
        name: string
      } | null>
      const customTree = new Ytree(customStructure, customValues, 'customRoot')

      expect(customTree.hasNode('customRoot')).toBe(true)
      expect(customTree.getRootId()).toBe('customRoot')
    })

    it('root node should have no parent', () => {
      expect(tree.getNodeParentFromKey('root')).toBeNull()
    })

    it('should expose structure and values maps', () => {
      expect(tree.structureMap).toBeDefined()
      expect(tree.valuesMap).toBeDefined()
    })
  })

  describe('createNode', () => {
    it('should create a node under root', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })

      expect(tree.hasNode('node1')).toBe(true)
      expect(tree.getNodeValueFromKey('node1')).toEqual({ name: 'Node 1' })
      expect(tree.getNodeParentFromKey('node1')).toBe('root')
    })

    it('should create nested nodes', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })
      tree.createNode('parent', 'child', { name: 'Child' })

      expect(tree.getNodeParentFromKey('child')).toBe('parent')
      expect(tree.getNodeChildrenFromKey('parent')).toContain('child')
    })

    it('should throw if node already exists', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })

      expect(() => {
        tree.createNode('root', 'node1', { name: 'Duplicate' })
      }).toThrow('Node node1 already exists')
    })

    it('should throw if parent does not exist', () => {
      expect(() => {
        tree.createNode('nonexistent', 'node1', { name: 'Node 1' })
      }).toThrow('Parent nonexistent does not exist')
    })

    it('should maintain creation order', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })
      tree.createNode('root', 'c', { name: 'C' })

      const children = tree.getNodeChildrenFromKey('root')
      expect(children).toEqual(['a', 'b', 'c'])
    })

    it('should work within a transaction', () => {
      ydoc.transact(() => {
        tree.createNode('root', 'parent', { name: 'Parent' })
        tree.createNode('parent', 'child1', { name: 'Child 1' })
        tree.createNode('parent', 'child2', { name: 'Child 2' })
      })

      expect(tree.hasNode('parent')).toBe(true)
      expect(tree.hasNode('child1')).toBe(true)
      expect(tree.hasNode('child2')).toBe(true)
      expect(tree.getNodeChildrenFromKey('parent')).toEqual([
        'child1',
        'child2',
      ])
    })
  })

  describe('updateNodeValue', () => {
    it('should update node value', () => {
      tree.createNode('root', 'node1', { name: 'Original' })
      tree.updateNodeValue('node1', { name: 'Updated' })

      expect(tree.getNodeValueFromKey('node1')).toEqual({ name: 'Updated' })
    })

    it('should throw if node does not exist', () => {
      expect(() => {
        tree.updateNodeValue('nonexistent', { name: 'Value' })
      }).toThrow('Node nonexistent does not exist')
    })

    it('should not trigger structural recomputation', () => {
      tree.createNode('root', 'node1', { name: 'Original' })

      const childrenBefore = tree.getNodeChildrenFromKey('root')

      tree.updateNodeValue('node1', { name: 'Updated' })

      const childrenAfter = tree.getNodeChildrenFromKey('root')
      expect(childrenAfter).toEqual(childrenBefore)
    })
  })

  describe('deleteNode', () => {
    it('should delete a node', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })
      tree.deleteNode('node1')

      expect(tree.hasNode('node1')).toBe(false)
    })

    it('should throw when trying to delete root', () => {
      expect(() => {
        tree.deleteNode('root')
      }).toThrow('Cannot delete root node')
    })

    it('should remove node from parent children list', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })
      tree.createNode('root', 'node2', { name: 'Node 2' })
      tree.deleteNode('node1')

      expect(tree.getNodeChildrenFromKey('root')).toEqual(['node2'])
    })

    it('should also delete value', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })
      tree.deleteNode('node1')

      expect(tree.getNodeValueFromKey('node1')).toBeNull()
    })
  })

  describe('deleteNodeAndDescendants', () => {
    it('should delete node and all descendants', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })
      tree.createNode('parent', 'child1', { name: 'Child 1' })
      tree.createNode('parent', 'child2', { name: 'Child 2' })
      tree.createNode('child1', 'grandchild', { name: 'Grandchild' })

      tree.deleteNodeAndDescendants('parent')

      expect(tree.hasNode('parent')).toBe(false)
      expect(tree.hasNode('child1')).toBe(false)
      expect(tree.hasNode('child2')).toBe(false)
      expect(tree.hasNode('grandchild')).toBe(false)
    })

    it('should throw when trying to delete root', () => {
      expect(() => {
        tree.deleteNodeAndDescendants('root')
      }).toThrow('Cannot delete root node')
    })

    it('should also delete all values', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })
      tree.createNode('parent', 'child', { name: 'Child' })

      tree.deleteNodeAndDescendants('parent')

      expect(tree.getNodeValueFromKey('parent')).toBeNull()
      expect(tree.getNodeValueFromKey('child')).toBeNull()
    })
  })

  describe('moveChildToParent', () => {
    it('should move node to new parent', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' })
      tree.createNode('root', 'parent2', { name: 'Parent 2' })
      tree.createNode('parent1', 'child', { name: 'Child' })

      tree.moveChildToParent('child', 'parent2')

      expect(tree.getNodeParentFromKey('child')).toBe('parent2')
      expect(tree.getNodeChildrenFromKey('parent1')).not.toContain('child')
      expect(tree.getNodeChildrenFromKey('parent2')).toContain('child')
    })

    it('should throw when trying to move root', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })

      expect(() => {
        tree.moveChildToParent('root', 'node1')
      }).toThrow('Cannot move root node')
    })

    it('should throw when moving node does not exist', () => {
      expect(() => {
        tree.moveChildToParent('nonexistent', 'root')
      }).toThrow('Node nonexistent does not exist')
    })

    it('should throw when the new parent does not exist', () => {
      tree.createNode('root', 'node', { name: 'Node' })

      expect(() => {
        tree.moveChildToParent('node', 'missing')
      }).toThrow('Parent missing does not exist')
    })

    it('should prevent cycle - moving node into its own descendant', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })
      tree.createNode('parent', 'child', { name: 'Child' })
      tree.createNode('child', 'grandchild', { name: 'Grandchild' })

      expect(() => {
        tree.moveChildToParent('parent', 'grandchild')
      }).toThrow('Cannot move node into its own descendant')
    })

    it('should prevent moving node into itself', () => {
      tree.createNode('root', 'node', { name: 'Node' })

      expect(() => {
        tree.moveChildToParent('node', 'node')
      }).toThrow('Cannot move node into its own descendant')
    })
  })

  describe('order operations', () => {
    beforeEach(() => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })
      tree.createNode('root', 'c', { name: 'C' })
    })

    it('setNodeOrderToStart should move node to beginning', () => {
      tree.setNodeOrderToStart('c')

      const children = tree.getNodeChildrenFromKey('root')
      expect(children[0]).toBe('c')
    })

    it('setNodeOrderToEnd should move node to end', () => {
      tree.setNodeOrderToEnd('a')

      const children = tree.getNodeChildrenFromKey('root')
      expect(children.at(-1)).toBe('a')
    })

    it('setNodeAfter should position node after specified sibling', () => {
      tree.setNodeAfter('a', 'b')

      const children = tree.getNodeChildrenFromKey('root')
      const aIndex = children.indexOf('a')
      const bIndex = children.indexOf('b')
      expect(aIndex).toBe(bIndex + 1)
    })

    it('setNodeBefore should position node before specified sibling', () => {
      tree.setNodeBefore('c', 'a')

      const children = tree.getNodeChildrenFromKey('root')
      const cIndex = children.indexOf('c')
      const aIndex = children.indexOf('a')
      expect(cIndex).toBe(aIndex - 1)
    })

    it('setNodeAfter should throw if nodes have different parents', () => {
      tree.createNode('root', 'other', { name: 'Other' })
      tree.createNode('other', 'child', { name: 'Child' })

      expect(() => {
        tree.setNodeAfter('a', 'child')
      }).toThrow('Nodes must have the same parent')
    })

    it('setNodeBefore should throw if nodes have different parents', () => {
      tree.createNode('root', 'other', { name: 'Other' })
      tree.createNode('other', 'child', { name: 'Child' })

      expect(() => {
        tree.setNodeBefore('a', 'child')
      }).toThrow('Nodes must have the same parent')
    })

    it('setNodeOrderToStart should be idempotent for first node', () => {
      const childrenBefore = tree.getNodeChildrenFromKey('root')
      tree.setNodeOrderToStart('a')
      const childrenAfter = tree.getNodeChildrenFromKey('root')

      expect(childrenAfter[0]).toBe('a')
      expect(childrenBefore[0]).toBe('a')
    })

    it('setNodeOrderToEnd should be idempotent for last node', () => {
      const childrenBefore = tree.getNodeChildrenFromKey('root')
      tree.setNodeOrderToEnd('c')
      const childrenAfter = tree.getNodeChildrenFromKey('root')

      expect(childrenAfter.at(-1)).toBe('c')
      expect(childrenBefore.at(-1)).toBe('c')
    })
  })

  describe('getAllDescendants', () => {
    it('should return all descendants', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('a', 'b', { name: 'B' })
      tree.createNode('a', 'c', { name: 'C' })
      tree.createNode('b', 'd', { name: 'D' })

      const descendants = tree.getAllDescendants('a')

      expect(descendants).toHaveLength(3)
      expect(descendants).toContain('b')
      expect(descendants).toContain('c')
      expect(descendants).toContain('d')
    })

    it('should return empty array for leaf node', () => {
      tree.createNode('root', 'leaf', { name: 'Leaf' })

      const descendants = tree.getAllDescendants('leaf')

      expect(descendants).toHaveLength(0)
    })

    it('should return empty array for non-existent node', () => {
      const descendants = tree.getAllDescendants('nonexistent')
      expect(descendants).toHaveLength(0)
    })
  })

  describe('sortChildrenByOrder', () => {
    it('should sort children according to tree order', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })
      tree.createNode('root', 'c', { name: 'C' })

      tree.setNodeOrderToStart('c')

      const sorted = tree.sortChildrenByOrder(['b', 'a', 'c'], 'root')

      expect(sorted[0]).toBe('c')
    })

    it('should filter out non-children', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })

      const sorted = tree.sortChildrenByOrder(['a', 'nonexistent', 'b'], 'root')

      expect(sorted).toEqual(['a', 'b'])
    })
  })

  describe('generateNodeKey', () => {
    it('should generate unique keys', () => {
      const key1 = tree.generateNodeKey()
      const key2 = tree.generateNodeKey()

      expect(key1).not.toBe(key2)
      expect(key1).toMatch(/^node-/u)
      expect(key2).toMatch(/^node-/u)
    })
  })

  describe('observe', () => {
    it('should call observer when tree structure changes', () => {
      const observer = vi.fn()
      tree.observe(observer)

      tree.createNode('root', 'node1', { name: 'Node 1' })

      expect(observer).toHaveBeenCalled()
    })

    it('should not call observer after unobserve', () => {
      const observer = vi.fn()
      tree.observe(observer)
      tree.unobserve(observer)

      tree.createNode('root', 'node1', { name: 'Node 1' })

      expect(observer).not.toHaveBeenCalled()
    })

    it('should support multiple observers', () => {
      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observe(observer1)
      tree.observe(observer2)

      tree.createNode('root', 'node1', { name: 'Node 1' })

      expect(observer1).toHaveBeenCalled()
      expect(observer2).toHaveBeenCalled()
    })

    it('should call observer on node move', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' })
      tree.createNode('root', 'parent2', { name: 'Parent 2' })
      tree.createNode('parent1', 'child', { name: 'Child' })

      const observer = vi.fn()
      tree.observe(observer)

      tree.moveChildToParent('child', 'parent2')

      expect(observer).toHaveBeenCalled()
    })

    it('should call observer on order change', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })

      const observer = vi.fn()
      tree.observe(observer)

      tree.setNodeOrderToStart('b')

      expect(observer).toHaveBeenCalled()
    })
  })

  describe('observeNode', () => {
    it('should call node observer when node value is updated', () => {
      tree.createNode('root', 'node1', { name: 'Original' })

      const observer = vi.fn()
      tree.observeNode('node1', observer)

      tree.updateNodeValue('node1', { name: 'Updated' })

      expect(observer).toHaveBeenCalled()
    })

    it('should not call node observer after unobserveNode', () => {
      tree.createNode('root', 'node1', { name: 'Original' })

      const observer = vi.fn()
      tree.observeNode('node1', observer)
      tree.unobserveNode('node1', observer)

      tree.updateNodeValue('node1', { name: 'Updated' })

      expect(observer).not.toHaveBeenCalled()
    })

    it('should support multiple observers on the same node', () => {
      tree.createNode('root', 'node1', { name: 'Original' })

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeNode('node1', observer1)
      tree.observeNode('node1', observer2)

      tree.updateNodeValue('node1', { name: 'Updated' })

      expect(observer1).toHaveBeenCalled()
      expect(observer2).toHaveBeenCalled()
    })

    it('should only notify the specific node observer, not others', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })
      tree.createNode('root', 'node2', { name: 'Node 2' })

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeNode('node1', observer1)
      tree.observeNode('node2', observer2)

      tree.updateNodeValue('node1', { name: 'Updated Node 1' })

      expect(observer1).toHaveBeenCalled()
      expect(observer2).not.toHaveBeenCalled()
    })

    it('should notify node observer when node is created', () => {
      const observer = vi.fn()
      tree.observeNode('future-node', observer)

      tree.createNode('root', 'future-node', { name: 'New Node' })

      expect(observer).toHaveBeenCalled()
    })

    it('notifies every node changed by one transaction while their values carry their own deep observers', () => {
      const doc = new Y.Doc()
      const deepTree = new Ytree<Y.Map<unknown>>(
        doc.getMap('structure') as Y.Map<Y.Map<string>>,
        doc.getMap('values') as Y.Map<Y.Map<unknown> | null>,
      )
      const nodeIds = ['node1', 'node2', 'node3']
      const valueMaps = nodeIds.map((nodeId) => {
        const value = new Y.Map<unknown>()
        deepTree.createNode('root', nodeId, value)
        value.observeDeep(() => {})
        return value
      })

      const observers = nodeIds.map(() => vi.fn())
      nodeIds.forEach((nodeId, i) =>
        deepTree.observeNode(nodeId, observers[i]!),
      )

      doc.transact(() => {
        for (const value of valueMaps) value.set('image', 'asset-id')
      })

      for (const observer of observers) expect(observer).toHaveBeenCalled()
    })
  })

  describe('observeNode richtext fragment filtering', () => {
    function createRichTextNode() {
      const doc = new Y.Doc()
      const structure = doc.getMap('structure') as Y.Map<Y.Map<string>>
      const values = doc.getMap('values') as Y.Map<Y.Map<unknown> | null>
      const richTree = new Ytree<Y.Map<unknown>>(structure, values)
      const nodeValue = new Y.Map<unknown>()
      richTree.createNode('root', 'node1', nodeValue)
      const fragment = new Y.XmlFragment()
      nodeValue.set('content', fragment)
      const paragraph = new Y.XmlElement('paragraph')
      const text = new Y.XmlText()
      paragraph.insert(0, [text])
      fragment.insert(0, [paragraph])
      text.insert(0, 'hello')
      return { richTree, nodeValue, fragment, paragraph, text }
    }

    it('skips text edits inside a richtext fragment', () => {
      const { richTree, text } = createRichTextNode()
      const observer = vi.fn()
      richTree.observeNode('node1', observer)

      text.insert(5, ' world')

      expect(observer).not.toHaveBeenCalled()
    })

    it('skips attribute changes on blocks inside a richtext fragment', () => {
      const { richTree, paragraph } = createRichTextNode()
      const observer = vi.fn()
      richTree.observeNode('node1', observer)

      paragraph.setAttribute('textAlign', 'center')

      expect(observer).not.toHaveBeenCalled()
    })

    it('notifies for block operations on the fragment itself', () => {
      const { richTree, fragment } = createRichTextNode()
      const observer = vi.fn()
      richTree.observeNode('node1', observer)

      fragment.insert(1, [new Y.XmlElement('paragraph')])

      expect(observer).toHaveBeenCalled()
    })

    it('notifies for non-richtext value changes on the same node', () => {
      const { richTree, nodeValue } = createRichTextNode()
      const observer = vi.fn()
      richTree.observeNode('node1', observer)

      nodeValue.set('title', 'changed')

      expect(observer).toHaveBeenCalled()
    })

    it('should clean up observer set when last observer is removed', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeNode('node1', observer1)
      tree.observeNode('node1', observer2)

      tree.unobserveNode('node1', observer1)
      tree.updateNodeValue('node1', { name: 'Update 1' })
      expect(observer2).toHaveBeenCalledTimes(1)

      tree.unobserveNode('node1', observer2)
      tree.updateNodeValue('node1', { name: 'Update 2' })
      expect(observer2).toHaveBeenCalledTimes(1)
    })

    it('should handle observing non-existent node gracefully', () => {
      const observer = vi.fn()

      expect(() => tree.observeNode('nonexistent', observer)).not.toThrow()
      expect(() => tree.unobserveNode('nonexistent', observer)).not.toThrow()
    })

    it('should notify on nested Y.Map changes', () => {
      const structure = ydoc.getMap('nestedStructure') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('nestedValues') as Y.Map<Y.Map<unknown> | null>
      const nestedTree = new Ytree<Y.Map<unknown> | null>(structure, values)

      const nodeValue = new Y.Map<unknown>()
      nodeValue.set('name', 'Original')
      nestedTree.createNode('root', 'node1', nodeValue)

      const observer = vi.fn()
      nestedTree.observeNode('node1', observer)

      const storedValue = nestedTree.getNodeValueFromKey(
        'node1',
      ) as Y.Map<unknown>
      storedValue.set('name', 'Updated')

      expect(observer).toHaveBeenCalled()
    })

    it('should notify when modifying deeply nested array item (document structure)', () => {
      // Mirrors document shape: values -> node (Y.Map) -> props -> stats (Y.Array) -> item.value

      const structure = ydoc.getMap('docStructure') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('docValues') as Y.Map<Y.Map<unknown> | null>
      const docTree = new Ytree<Y.Map<unknown> | null>(structure, values)

      const statItem = new Y.Map<unknown>([
        ['value', '10K+'],
        ['label', 'Users'],
      ])
      const statsArray = Y.Array.from([statItem])
      const propsMap = new Y.Map<unknown>([['stats', statsArray]])
      const nodeMap = new Y.Map<unknown>([
        ['type', 'Stats'],
        ['props', propsMap],
      ])

      docTree.createNode('root', 'node1', nodeMap)

      const observer = vi.fn()
      docTree.observeNode('node1', observer)

      const storedNode = docTree.getNodeValueFromKey('node1') as Y.Map<unknown>
      const storedProps = storedNode.get('props') as Y.Map<unknown>
      const storedStats = storedProps.get('stats') as Y.Array<Y.Map<unknown>>
      const storedStatItem = storedStats.get(0)
      storedStatItem.set('value', '20K+')

      expect(observer).toHaveBeenCalled()
    })

    it('should notify when node value set separately from tree.createNode (document pattern)', () => {
      // Mirrors document.addNode: createNode(null) then values.set() separately

      const structure = ydoc.getMap('docStructure2') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('docValues2') as Y.Map<Y.Map<unknown> | null>
      const docTree = new Ytree<Y.Map<unknown> | null>(structure, values)

      docTree.createNode('root', 'node1', null)

      const statItem = new Y.Map<unknown>([
        ['value', '10K+'],
        ['label', 'Users'],
      ])
      const statsArray = Y.Array.from([statItem])
      const propsMap = new Y.Map<unknown>([['stats', statsArray]])
      const nodeMap = new Y.Map<unknown>([
        ['type', 'Stats'],
        ['props', propsMap],
      ])
      values.set('node1', nodeMap)

      const observer = vi.fn()
      docTree.observeNode('node1', observer)

      const storedNode = values.get('node1') as Y.Map<unknown>
      const storedProps = storedNode.get('props') as Y.Map<unknown>
      const storedStats = storedProps.get('stats') as Y.Array<Y.Map<unknown>>
      const storedStatItem = storedStats.get(0)
      storedStatItem.set('value', '20K+')

      expect(observer).toHaveBeenCalled()
    })

    it('should notify when modifying array item via delete+insert (proxy pattern)', () => {
      // Proxy array-item set does delete(index) + insert(index), not an in-place update

      const structure = ydoc.getMap('docStructure3') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('docValues3') as Y.Map<Y.Map<unknown> | null>
      const docTree = new Ytree<Y.Map<unknown> | null>(structure, values)

      docTree.createNode('root', 'node1', null)

      const statItem = new Y.Map<unknown>([
        ['value', '10K+'],
        ['label', 'Users'],
      ])
      const statsArray = Y.Array.from([statItem])
      const propsMap = new Y.Map<unknown>([['stats', statsArray]])
      const nodeMap = new Y.Map<unknown>([
        ['type', 'Stats'],
        ['props', propsMap],
      ])
      values.set('node1', nodeMap)

      const observer = vi.fn()
      docTree.observeNode('node1', observer)

      const storedNode = values.get('node1') as Y.Map<unknown>
      const storedProps = storedNode.get('props') as Y.Map<unknown>
      const storedStats = storedProps.get('stats') as Y.Array<Y.Map<unknown>>

      ydoc.transact(() => {
        storedStats.delete(0, 1)
        const newStatItem = new Y.Map<unknown>([
          ['value', '20K+'],
          ['label', 'Users'],
        ])
        storedStats.insert(0, [newStatItem])
      })

      expect(observer).toHaveBeenCalled()
    })

    it('should handle transaction with multiple node changes', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })
      tree.createNode('root', 'node2', { name: 'Node 2' })

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeNode('node1', observer1)
      tree.observeNode('node2', observer2)

      ydoc.transact(() => {
        tree.updateNodeValue('node1', { name: 'Updated 1' })
        tree.updateNodeValue('node2', { name: 'Updated 2' })
      })

      expect(observer1).toHaveBeenCalled()
      expect(observer2).toHaveBeenCalled()
    })

    it('keeps observers registered across delete and re-create of the same key', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })

      const observer = vi.fn()
      tree.observeNode('node1', observer)

      tree.deleteNode('node1')
      tree.createNode('root', 'node1', { name: 'New Node 1' })

      observer.mockClear()
      tree.updateNodeValue('node1', { name: 'Updated' })

      expect(observer).toHaveBeenCalled()
    })

    it('keeps observers registered across deleteNodeAndDescendants and re-create', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })
      tree.createNode('parent', 'child', { name: 'Child' })

      const parentObserver = vi.fn()
      const childObserver = vi.fn()
      tree.observeNode('parent', parentObserver)
      tree.observeNode('child', childObserver)

      tree.deleteNodeAndDescendants('parent')

      tree.createNode('root', 'parent', { name: 'New Parent' })
      tree.createNode('parent', 'child', { name: 'New Child' })

      parentObserver.mockClear()
      childObserver.mockClear()

      tree.updateNodeValue('parent', { name: 'Updated Parent' })
      tree.updateNodeValue('child', { name: 'Updated Child' })

      expect(parentObserver).toHaveBeenCalled()
      expect(childObserver).toHaveBeenCalled()
    })
  })

  describe('observeChildren', () => {
    it('should call children observer when child is added', () => {
      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.createNode('root', 'child1', { name: 'Child 1' })

      expect(observer).toHaveBeenCalled()
    })

    it('should call children observer when child is deleted', () => {
      tree.createNode('root', 'child1', { name: 'Child 1' })

      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.deleteNode('child1')

      expect(observer).toHaveBeenCalled()
    })

    it('should not call children observer after unobserveChildren', () => {
      const observer = vi.fn()
      tree.observeChildren('root', observer)
      tree.unobserveChildren('root', observer)

      tree.createNode('root', 'child1', { name: 'Child 1' })

      expect(observer).not.toHaveBeenCalled()
    })

    it('should support multiple observers on the same parent', () => {
      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeChildren('root', observer1)
      tree.observeChildren('root', observer2)

      tree.createNode('root', 'child1', { name: 'Child 1' })

      expect(observer1).toHaveBeenCalled()
      expect(observer2).toHaveBeenCalled()
    })

    it('should only notify the specific parent observer, not others', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' })
      tree.createNode('root', 'parent2', { name: 'Parent 2' })

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeChildren('parent1', observer1)
      tree.observeChildren('parent2', observer2)

      tree.createNode('parent1', 'child', { name: 'Child' })

      expect(observer1).toHaveBeenCalled()
      expect(observer2).not.toHaveBeenCalled()
    })

    it('should call children observer when child order changes', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })
      tree.createNode('root', 'c', { name: 'C' })

      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.setNodeOrderToStart('c')

      expect(observer).toHaveBeenCalled()
    })

    it('should call both old and new parent observers when child is moved', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' })
      tree.createNode('root', 'parent2', { name: 'Parent 2' })
      tree.createNode('parent1', 'child', { name: 'Child' })

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeChildren('parent1', observer1)
      tree.observeChildren('parent2', observer2)

      tree.moveChildToParent('child', 'parent2')

      expect(observer1).toHaveBeenCalled()
      expect(observer2).toHaveBeenCalled()
    })

    it('stops notifying the former parent once a child loses its parentKey', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })
      tree.createNode('parent', 'child', { name: 'Child' })
      const childMap = tree.structureMap.get('child')
      childMap?.delete('parentKey')

      const observer = vi.fn()
      tree.observeChildren('parent', observer)
      childMap?.set('orderIndex', 'a5')

      expect(tree.getNodeChildrenFromKey('parent')).toEqual([])
      expect(observer).not.toHaveBeenCalled()
    })

    it('should handle observing non-existent parent gracefully', () => {
      const observer = vi.fn()

      expect(() => tree.observeChildren('nonexistent', observer)).not.toThrow()
      expect(() =>
        tree.unobserveChildren('nonexistent', observer),
      ).not.toThrow()
    })

    it('should clean up observer set when last observer is removed', () => {
      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeChildren('root', observer1)
      tree.observeChildren('root', observer2)

      tree.unobserveChildren('root', observer1)
      tree.createNode('root', 'child1', { name: 'Child 1' })
      expect(observer2).toHaveBeenCalledTimes(1)

      tree.unobserveChildren('root', observer2)
      tree.createNode('root', 'child2', { name: 'Child 2' })
      expect(observer2).toHaveBeenCalledTimes(1)
    })

    it('should notify on setNodeAfter reorder', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })

      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.setNodeAfter('a', 'b')

      expect(observer).toHaveBeenCalled()
    })

    it('should notify on setNodeBefore reorder', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })

      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.setNodeBefore('b', 'a')

      expect(observer).toHaveBeenCalled()
    })

    it('should notify on setNodeOrderToEnd', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })

      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.setNodeOrderToEnd('a')

      expect(observer).toHaveBeenCalled()
    })

    it('should handle transaction with multiple children changes', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' })
      tree.createNode('root', 'parent2', { name: 'Parent 2' })

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree.observeChildren('parent1', observer1)
      tree.observeChildren('parent2', observer2)

      ydoc.transact(() => {
        tree.createNode('parent1', 'child1', { name: 'Child 1' })
        tree.createNode('parent2', 'child2', { name: 'Child 2' })
      })

      expect(observer1).toHaveBeenCalled()
      expect(observer2).toHaveBeenCalled()
    })

    it('should not notify children observer when node value changes', () => {
      tree.createNode('root', 'child1', { name: 'Child 1' })

      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.updateNodeValue('child1', { name: 'Updated' })

      expect(observer).not.toHaveBeenCalled()
    })

    it('should notify when deleteNodeAndDescendants removes children', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })
      tree.createNode('parent', 'child1', { name: 'Child 1' })
      tree.createNode('parent', 'child2', { name: 'Child 2' })

      const rootObserver = vi.fn()
      const parentObserver = vi.fn()
      tree.observeChildren('root', rootObserver)
      tree.observeChildren('parent', parentObserver)

      tree.deleteNodeAndDescendants('parent')

      expect(rootObserver).toHaveBeenCalled()
      expect(parentObserver).toHaveBeenCalled()
    })

    it('should work correctly with pre-registered observer before children exist', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })

      const observer = vi.fn()
      tree.observeChildren('parent', observer)

      expect(observer).not.toHaveBeenCalled()

      tree.createNode('parent', 'child', { name: 'Child' })

      expect(observer).toHaveBeenCalled()
    })

    it('should handle rapid add/remove operations', () => {
      const observer = vi.fn()
      tree.observeChildren('root', observer)

      tree.createNode('root', 'temp1', { name: 'Temp 1' })
      tree.createNode('root', 'temp2', { name: 'Temp 2' })
      tree.deleteNode('temp1')
      tree.createNode('root', 'temp3', { name: 'Temp 3' })
      tree.deleteNode('temp2')

      expect(observer.mock.calls.length).toBeGreaterThanOrEqual(4)
    })

    it('should isolate children observers from node observers', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' })

      const childrenObserver = vi.fn()
      const nodeObserver = vi.fn()
      tree.observeChildren('root', childrenObserver)
      tree.observeNode('node1', nodeObserver)

      tree.updateNodeValue('node1', { name: 'Updated' })
      expect(nodeObserver).toHaveBeenCalled()
      expect(childrenObserver).not.toHaveBeenCalled()

      nodeObserver.mockClear()
      childrenObserver.mockClear()

      tree.createNode('root', 'node2', { name: 'Node 2' })
      expect(childrenObserver).toHaveBeenCalled()
      expect(nodeObserver).not.toHaveBeenCalled()
    })
  })

  describe('destroy', () => {
    it('stops notifying observers while a live tree on the same maps keeps working', () => {
      const structure = ydoc.getMap('structure') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('values') as Y.Map<{ name: string } | null>
      const live = new Ytree<{ name: string }>(structure, values)
      tree.createNode('root', 'node1', { name: 'Node 1' })
      const structureObserver = vi.fn()
      const childrenObserver = vi.fn()
      const nodeObserver = vi.fn()
      tree.observe(structureObserver)
      tree.observeChildren('root', childrenObserver)
      tree.observeNode('node1', nodeObserver)

      tree.destroy()
      live.createNode('root', 'node2', { name: 'Node 2' })
      live.updateNodeValue('node1', { name: 'Renamed' })

      expect(structureObserver).not.toHaveBeenCalled()
      expect(childrenObserver).not.toHaveBeenCalled()
      expect(nodeObserver).not.toHaveBeenCalled()
      expect(live.getNodeChildrenFromKey('root')).toEqual(['node1', 'node2'])
    })

    it('removes its deep observers from the maps', () => {
      const structure = ydoc.getMap('structure') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('values') as Y.Map<{ name: string } | null>
      const before = [deepObserverCount(structure), deepObserverCount(values)]
      const extra = new Ytree<{ name: string }>(structure, values)
      expect(deepObserverCount(structure)).toBe(before[0]! + 1)

      extra.destroy()

      expect(deepObserverCount(structure)).toBe(before[0])
      expect(deepObserverCount(values)).toBe(before[1])
    })

    it('disposes with using', () => {
      const structure = ydoc.getMap('structure') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('values') as Y.Map<{ name: string } | null>
      const before = deepObserverCount(structure)
      {
        using scoped = new Ytree<{ name: string }>(structure, values)
        expect(scoped.hasNode('root')).toBe(true)
        expect(deepObserverCount(structure)).toBe(before + 1)
      }
      expect(deepObserverCount(structure)).toBe(before)
    })

    it('refuses writes once destroyed and ignores a second destroy', () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
      tree.createNode('root', 'node1', { name: 'Node 1' })
      tree.destroy()
      tree.destroy()

      expect(() => tree.createNode('root', 'node2', null)).toThrow(
        'Ytree is destroyed',
      )
      expect(() => tree.deleteNodeAndDescendants('node1')).toThrow(
        'Ytree is destroyed',
      )
      expect(() => tree.setNodeOrderToStart('node1')).toThrow(
        'Ytree is destroyed',
      )
      expect(errors).not.toHaveBeenCalled()
      expect(ydoc.getMap('structure').has('node1')).toBe(true)
      errors.mockRestore()
    })
  })

  describe('Yjs synchronization', () => {
    it('should sync between two YTreeOptimized instances on same Y.Doc', () => {
      const structure = ydoc.getMap('sharedStructure') as Y.Map<Y.Map<string>>
      const values = ydoc.getMap('sharedValues') as Y.Map<{
        name: string
      } | null>

      const tree1 = new Ytree<{ name: string }>(structure, values)
      const tree2 = new Ytree<{ name: string }>(structure, values)

      tree1.createNode('root', 'node1', { name: 'From Tree 1' })

      expect(tree2.hasNode('node1')).toBe(true)
      expect(tree2.getNodeValueFromKey('node1')).toEqual({
        name: 'From Tree 1',
      })
    })

    it('should sync changes between two Y.Docs', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()
      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      tree1.createNode('root', 'node1', { name: 'Node 1' })

      const update = Y.encodeStateAsUpdate(doc1)
      Y.applyUpdate(doc2, update)

      expect(tree2.hasNode('node1')).toBe(true)
      expect(tree2.getNodeValueFromKey('node1')).toEqual({ name: 'Node 1' })
    })

    it('should sync order changes between two Y.Docs', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'a', { name: 'A' })
      tree1.createNode('root', 'b', { name: 'B' })
      tree1.createNode('root', 'c', { name: 'C' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      tree1.setNodeOrderToStart('c')
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(tree2.getNodeChildrenFromKey('root')[0]).toBe('c')
    })

    it('should sync move operations between two Y.Docs', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'parent1', { name: 'Parent 1' })
      tree1.createNode('root', 'parent2', { name: 'Parent 2' })
      tree1.createNode('parent1', 'child', { name: 'Child' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      tree1.moveChildToParent('child', 'parent2')
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(tree2.getNodeParentFromKey('child')).toBe('parent2')
      expect(tree2.getNodeChildrenFromKey('parent2')).toContain('child')
    })
  })

  describe('remote sync with observers', () => {
    it('should notify children observer when remote peer adds a child', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      const observer = vi.fn()
      tree2.observeChildren('root', observer)

      tree1.createNode('root', 'child1', { name: 'Child 1' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(observer).toHaveBeenCalled()
      expect(tree2.getNodeChildrenFromKey('root')).toContain('child1')
    })

    it('should notify children observer when remote peer deletes a child', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'child1', { name: 'Child 1' })

      // Initial sync - tree2 must be created after sync to have correct state
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))
      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      expect(tree2.hasNode('child1')).toBe(true)

      const observer = vi.fn()
      tree2.observeChildren('root', observer)

      tree1.deleteNode('child1')

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(observer).toHaveBeenCalled()
      expect(tree2.getNodeChildrenFromKey('root')).not.toContain('child1')
    })
    it('should notify both parent observers when remote peer moves a child', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'parent1', { name: 'Parent 1' })
      tree1.createNode('root', 'parent2', { name: 'Parent 2' })
      tree1.createNode('parent1', 'child', { name: 'Child' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      const observer1 = vi.fn()
      const observer2 = vi.fn()
      tree2.observeChildren('parent1', observer1)
      tree2.observeChildren('parent2', observer2)

      tree1.moveChildToParent('child', 'parent2')

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(observer1).toHaveBeenCalled()
      expect(observer2).toHaveBeenCalled()
      expect(tree2.getNodeChildrenFromKey('parent1')).not.toContain('child')
      expect(tree2.getNodeChildrenFromKey('parent2')).toContain('child')
    })

    it('should notify children observer when remote peer reorders children', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'a', { name: 'A' })
      tree1.createNode('root', 'b', { name: 'B' })
      tree1.createNode('root', 'c', { name: 'C' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      const observer = vi.fn()
      tree2.observeChildren('root', observer)

      tree1.setNodeOrderToStart('c')

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(observer).toHaveBeenCalled()
      expect(tree2.getNodeChildrenFromKey('root')[0]).toBe('c')
    })

    it('should notify node observer when remote peer updates node value', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'node1', { name: 'Original' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      const observer = vi.fn()
      tree2.observeNode('node1', observer)

      tree1.updateNodeValue('node1', { name: 'Updated' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(observer).toHaveBeenCalled()
      expect(tree2.getNodeValueFromKey('node1')).toEqual({ name: 'Updated' })
    })

    it('keeps notifying node observers after a remote peer deletes and re-creates the node', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'node1', { name: 'Node 1' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      const observer = vi.fn()
      tree2.observeNode('node1', observer)

      tree1.deleteNode('node1')
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      tree1.createNode('root', 'node1', { name: 'New Node 1' })
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      observer.mockClear()

      tree1.updateNodeValue('node1', { name: 'Updated' })
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(observer).toHaveBeenCalled()
    })

    it('should handle remote deleteNodeAndDescendants correctly', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      tree1.createNode('root', 'parent', { name: 'Parent' })
      tree1.createNode('parent', 'child1', { name: 'Child 1' })
      tree1.createNode('parent', 'child2', { name: 'Child 2' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      const rootObserver = vi.fn()
      const parentObserver = vi.fn()
      const child1Observer = vi.fn()
      tree2.observeChildren('root', rootObserver)
      tree2.observeChildren('parent', parentObserver)
      tree2.observeNode('child1', child1Observer)

      tree1.deleteNodeAndDescendants('parent')

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(rootObserver).toHaveBeenCalled()
      expect(tree2.hasNode('parent')).toBe(false)
      expect(tree2.hasNode('child1')).toBe(false)
      expect(tree2.hasNode('child2')).toBe(false)
    })

    it('should maintain parent cache correctly across remote syncs', () => {
      const { doc1, doc2, structure2, values2, tree1 } = createDocPair()

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)

      tree1.createNode('root', 'parent', { name: 'Parent' })
      tree1.createNode('parent', 'child', { name: 'Child' })

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(tree2.getNodeParentFromKey('child')).toBe('parent')
      expect(tree2.getNodeParentFromKey('parent')).toBe('root')

      tree1.createNode('root', 'newParent', { name: 'New Parent' })
      tree1.moveChildToParent('child', 'newParent')

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))

      expect(tree2.getNodeParentFromKey('child')).toBe('newParent')
    })

    it('should handle concurrent operations from multiple peers', () => {
      const doc1 = new Y.Doc()
      const doc2 = new Y.Doc()
      const doc3 = new Y.Doc()

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>
      const structure3 = doc3.getMap('structure') as Y.Map<Y.Map<string>>
      const values3 = doc3.getMap('values') as Y.Map<{ name: string } | null>

      const tree1 = new Ytree<{ name: string }>(structure1, values1)

      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1))
      Y.applyUpdate(doc3, Y.encodeStateAsUpdate(doc1))

      const tree2 = new Ytree<{ name: string }>(structure2, values2)
      const tree3 = new Ytree<{ name: string }>(structure3, values3)

      const observer = vi.fn()
      tree3.observeChildren('root', observer)

      tree1.createNode('root', 'from-tree1', { name: 'From Tree 1' })
      tree2.createNode('root', 'from-tree2', { name: 'From Tree 2' })

      Y.applyUpdate(doc3, Y.encodeStateAsUpdate(doc1))

      Y.applyUpdate(doc3, Y.encodeStateAsUpdate(doc2))

      expect(observer.mock.calls.length).toBeGreaterThanOrEqual(2)

      expect(tree3.hasNode('from-tree1')).toBe(true)
      expect(tree3.hasNode('from-tree2')).toBe(true)
    })
  })

  describe('root node behavior', () => {
    it('children of root should list root as parent', () => {
      tree.createNode('root', 'child', { name: 'Child' })
      expect(tree.getNodeParentFromKey('child')).toBe('root')
    })

    it('root children should be retrievable', () => {
      tree.createNode('root', 'child1', { name: 'Child 1' })
      tree.createNode('root', 'child2', { name: 'Child 2' })

      const children = tree.getNodeChildrenFromKey('root')
      expect(children).toContain('child1')
      expect(children).toContain('child2')
    })
  })

  describe('transaction support', () => {
    it('should handle nested node creation within transaction', () => {
      ydoc.transact(() => {
        tree.createNode('root', 'stack', { name: 'Stack' })
        tree.createNode('stack', 'slot', { name: 'Slot' })
        tree.createNode('slot', 'text1', { name: 'Text 1' })
        tree.createNode('slot', 'text2', { name: 'Text 2' })
      })

      expect(tree.getNodeChildrenFromKey('root')).toEqual(['stack'])
      expect(tree.getNodeChildrenFromKey('stack')).toEqual(['slot'])
      expect(tree.getNodeChildrenFromKey('slot')).toEqual(['text1', 'text2'])
    })

    it('should maintain order within transaction', () => {
      ydoc.transact(() => {
        tree.createNode('root', 'a', { name: 'A' })
        tree.createNode('root', 'b', { name: 'B' })
        tree.createNode('root', 'c', { name: 'C' })
      })

      const children = tree.getNodeChildrenFromKey('root')
      expect(children).toEqual(['a', 'b', 'c'])
    })

    it('should handle complex operations within single transaction', () => {
      tree.createNode('root', 'parent', { name: 'Parent' })

      ydoc.transact(() => {
        tree.createNode('parent', 'child1', { name: 'Child 1' })
        tree.createNode('parent', 'child2', { name: 'Child 2' })
        tree.createNode('parent', 'child3', { name: 'Child 3' })
        tree.setNodeOrderToStart('child3')
      })

      const children = tree.getNodeChildrenFromKey('parent')
      expect(children[0]).toBe('child3')
    })
  })

  describe('incremental updates (performance characteristics)', () => {
    it('should only mark affected parent as dirty on add', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' })
      tree.createNode('root', 'parent2', { name: 'Parent 2' })

      tree.getNodeChildrenFromKey('parent1')
      tree.getNodeChildrenFromKey('parent2')

      tree.createNode('parent1', 'child', { name: 'Child' })

      const parent2Children = tree.getNodeChildrenFromKey('parent2')
      expect(parent2Children).toEqual([])
    })

    it('should only mark affected parents as dirty on move', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' })
      tree.createNode('root', 'parent2', { name: 'Parent 2' })
      tree.createNode('root', 'parent3', { name: 'Parent 3' })
      tree.createNode('parent1', 'child', { name: 'Child' })

      tree.getNodeChildrenFromKey('parent1')
      tree.getNodeChildrenFromKey('parent2')
      tree.getNodeChildrenFromKey('parent3')

      tree.moveChildToParent('child', 'parent2')

      expect(tree.getNodeChildrenFromKey('parent1')).toEqual([])
      expect(tree.getNodeChildrenFromKey('parent2')).toEqual(['child'])
      expect(tree.getNodeChildrenFromKey('parent3')).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('should handle empty tree queries', () => {
      expect(tree.getNodeChildrenFromKey('root')).toEqual([])
      expect(tree.getAllDescendants('root')).toEqual([])
    })

    it('should handle null values', () => {
      tree.createNode('root', 'node1', null)
      expect(tree.getNodeValueFromKey('node1')).toBeNull()
    })

    it('should handle deep nesting', () => {
      let parentKey = 'root'
      for (let i = 0; i < 10; i++) {
        const nodeKey = `level-${i}`
        tree.createNode(parentKey, nodeKey, { name: `Level ${i}` })
        parentKey = nodeKey
      }

      expect(tree.hasNode('level-9')).toBe(true)
      expect(tree.getNodeParentFromKey('level-9')).toBe('level-8')

      const descendants = tree.getAllDescendants('root')
      expect(descendants).toHaveLength(10)
    })

    it('should handle wide tree', () => {
      for (let i = 0; i < 100; i++) {
        tree.createNode('root', `node-${i}`, { name: `Node ${i}` })
      }

      const children = tree.getNodeChildrenFromKey('root')
      expect(children).toHaveLength(100)

      for (let i = 0; i < 100; i++) {
        expect(children[i]).toBe(`node-${i}`)
      }
    })

    it('should handle rapid reordering', () => {
      tree.createNode('root', 'a', { name: 'A' })
      tree.createNode('root', 'b', { name: 'B' })
      tree.createNode('root', 'c', { name: 'C' })

      tree.setNodeOrderToStart('c')
      tree.setNodeOrderToEnd('c')
      tree.setNodeAfter('a', 'b')
      tree.setNodeBefore('a', 'c')

      const children = tree.getNodeChildrenFromKey('root')
      expect(children).toHaveLength(3)
      expect(new Set(children)).toEqual(new Set(['a', 'b', 'c']))
    })
  })
})
