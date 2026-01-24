import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { Ytree } from './ytree';

describe('YTree', () => {
  let ydoc: Y.Doc;
  let tree: Ytree<{ name: string }>;

  beforeEach(() => {
    ydoc = new Y.Doc();
    const structure = ydoc.getMap('structure') as Y.Map<Y.Map<string>>;
    const values = ydoc.getMap('values') as Y.Map<{ name: string } | null>;
    tree = new Ytree<{ name: string }>(structure, values);
  });

  describe('initialization', () => {
    it('should create root node on initialization', () => {
      expect(tree.hasNode('root')).toBe(true);
      expect(tree.getRootId()).toBe('root');
    });

    it('should allow custom root id', () => {
      const customStructure = ydoc.getMap('customStructure') as Y.Map<
        Y.Map<string>
      >;
      const customValues = ydoc.getMap('customValues') as Y.Map<{
        name: string;
      } | null>;
      const customTree = new Ytree(customStructure, customValues, 'customRoot');

      expect(customTree.hasNode('customRoot')).toBe(true);
      expect(customTree.getRootId()).toBe('customRoot');
    });

    it('root node should have no parent', () => {
      expect(tree.getNodeParentFromKey('root')).toBeNull();
    });

    it('should expose structure and values maps', () => {
      expect(tree.structureMap).toBeDefined();
      expect(tree.valuesMap).toBeDefined();
    });
  });

  describe('createNode', () => {
    it('should create a node under root', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });

      expect(tree.hasNode('node1')).toBe(true);
      expect(tree.getNodeValueFromKey('node1')).toEqual({ name: 'Node 1' });
      expect(tree.getNodeParentFromKey('node1')).toBe('root');
    });

    it('should create nested nodes', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });
      tree.createNode('parent', 'child', { name: 'Child' });

      expect(tree.getNodeParentFromKey('child')).toBe('parent');
      expect(tree.getNodeChildrenFromKey('parent')).toContain('child');
    });

    it('should throw if node already exists', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });

      expect(() => {
        tree.createNode('root', 'node1', { name: 'Duplicate' });
      }).toThrow('Node node1 already exists');
    });

    it('should throw if parent does not exist', () => {
      expect(() => {
        tree.createNode('nonexistent', 'node1', { name: 'Node 1' });
      }).toThrow('Parent nonexistent does not exist');
    });

    it('should maintain creation order', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });
      tree.createNode('root', 'c', { name: 'C' });

      const children = tree.getNodeChildrenFromKey('root');
      expect(children).toEqual(['a', 'b', 'c']);
    });

    it('should work within a transaction', () => {
      ydoc.transact(() => {
        tree.createNode('root', 'parent', { name: 'Parent' });
        tree.createNode('parent', 'child1', { name: 'Child 1' });
        tree.createNode('parent', 'child2', { name: 'Child 2' });
      });

      expect(tree.hasNode('parent')).toBe(true);
      expect(tree.hasNode('child1')).toBe(true);
      expect(tree.hasNode('child2')).toBe(true);
      expect(tree.getNodeChildrenFromKey('parent')).toEqual([
        'child1',
        'child2',
      ]);
    });
  });

  describe('updateNodeValue', () => {
    it('should update node value', () => {
      tree.createNode('root', 'node1', { name: 'Original' });
      tree.updateNodeValue('node1', { name: 'Updated' });

      expect(tree.getNodeValueFromKey('node1')).toEqual({ name: 'Updated' });
    });

    it('should throw if node does not exist', () => {
      expect(() => {
        tree.updateNodeValue('nonexistent', { name: 'Value' });
      }).toThrow('Node nonexistent does not exist');
    });

    it('should not trigger structural recomputation', () => {
      tree.createNode('root', 'node1', { name: 'Original' });

      // Get children to populate cache
      const childrenBefore = tree.getNodeChildrenFromKey('root');

      // Update value - should not invalidate cache
      tree.updateNodeValue('node1', { name: 'Updated' });

      // Children should still be cached (same reference if no dirty flag)
      const childrenAfter = tree.getNodeChildrenFromKey('root');
      expect(childrenAfter).toEqual(childrenBefore);
    });
  });

  describe('deleteNode', () => {
    it('should delete a node', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });
      tree.deleteNode('node1');

      expect(tree.hasNode('node1')).toBe(false);
    });

    it('should throw when trying to delete root', () => {
      expect(() => {
        tree.deleteNode('root');
      }).toThrow('Cannot delete root node');
    });

    it('should remove node from parent children list', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });
      tree.createNode('root', 'node2', { name: 'Node 2' });
      tree.deleteNode('node1');

      expect(tree.getNodeChildrenFromKey('root')).toEqual(['node2']);
    });

    it('should also delete value', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });
      tree.deleteNode('node1');

      expect(tree.getNodeValueFromKey('node1')).toBeNull();
    });
  });

  describe('deleteNodeAndDescendants', () => {
    it('should delete node and all descendants', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });
      tree.createNode('parent', 'child1', { name: 'Child 1' });
      tree.createNode('parent', 'child2', { name: 'Child 2' });
      tree.createNode('child1', 'grandchild', { name: 'Grandchild' });

      tree.deleteNodeAndDescendants('parent');

      expect(tree.hasNode('parent')).toBe(false);
      expect(tree.hasNode('child1')).toBe(false);
      expect(tree.hasNode('child2')).toBe(false);
      expect(tree.hasNode('grandchild')).toBe(false);
    });

    it('should throw when trying to delete root', () => {
      expect(() => {
        tree.deleteNodeAndDescendants('root');
      }).toThrow('Cannot delete root node');
    });

    it('should also delete all values', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });
      tree.createNode('parent', 'child', { name: 'Child' });

      tree.deleteNodeAndDescendants('parent');

      expect(tree.getNodeValueFromKey('parent')).toBeNull();
      expect(tree.getNodeValueFromKey('child')).toBeNull();
    });
  });

  describe('moveChildToParent', () => {
    it('should move node to new parent', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' });
      tree.createNode('root', 'parent2', { name: 'Parent 2' });
      tree.createNode('parent1', 'child', { name: 'Child' });

      tree.moveChildToParent('child', 'parent2');

      expect(tree.getNodeParentFromKey('child')).toBe('parent2');
      expect(tree.getNodeChildrenFromKey('parent1')).not.toContain('child');
      expect(tree.getNodeChildrenFromKey('parent2')).toContain('child');
    });

    it('should throw when trying to move root', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });

      expect(() => {
        tree.moveChildToParent('root', 'node1');
      }).toThrow('Cannot move root node');
    });

    it('should throw when moving node does not exist', () => {
      expect(() => {
        tree.moveChildToParent('nonexistent', 'root');
      }).toThrow('Node nonexistent does not exist');
    });

    it('should prevent cycle - moving node into its own descendant', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });
      tree.createNode('parent', 'child', { name: 'Child' });
      tree.createNode('child', 'grandchild', { name: 'Grandchild' });

      expect(() => {
        tree.moveChildToParent('parent', 'grandchild');
      }).toThrow('Cannot move node into its own descendant');
    });

    it('should prevent moving node into itself', () => {
      tree.createNode('root', 'node', { name: 'Node' });

      expect(() => {
        tree.moveChildToParent('node', 'node');
      }).toThrow('Cannot move node into its own descendant');
    });
  });

  describe('order operations', () => {
    beforeEach(() => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });
      tree.createNode('root', 'c', { name: 'C' });
    });

    it('setNodeOrderToStart should move node to beginning', () => {
      tree.setNodeOrderToStart('c');

      const children = tree.getNodeChildrenFromKey('root');
      expect(children[0]).toBe('c');
    });

    it('setNodeOrderToEnd should move node to end', () => {
      tree.setNodeOrderToEnd('a');

      const children = tree.getNodeChildrenFromKey('root');
      expect(children[children.length - 1]).toBe('a');
    });

    it('setNodeAfter should position node after specified sibling', () => {
      tree.setNodeAfter('a', 'b');

      const children = tree.getNodeChildrenFromKey('root');
      const aIndex = children.indexOf('a');
      const bIndex = children.indexOf('b');
      expect(aIndex).toBe(bIndex + 1);
    });

    it('setNodeBefore should position node before specified sibling', () => {
      tree.setNodeBefore('c', 'a');

      const children = tree.getNodeChildrenFromKey('root');
      const cIndex = children.indexOf('c');
      const aIndex = children.indexOf('a');
      expect(cIndex).toBe(aIndex - 1);
    });

    it('setNodeAfter should throw if nodes have different parents', () => {
      tree.createNode('root', 'other', { name: 'Other' });
      tree.createNode('other', 'child', { name: 'Child' });

      expect(() => {
        tree.setNodeAfter('a', 'child');
      }).toThrow('Nodes must have the same parent');
    });

    it('setNodeBefore should throw if nodes have different parents', () => {
      tree.createNode('root', 'other', { name: 'Other' });
      tree.createNode('other', 'child', { name: 'Child' });

      expect(() => {
        tree.setNodeBefore('a', 'child');
      }).toThrow('Nodes must have the same parent');
    });

    it('setNodeOrderToStart should be idempotent for first node', () => {
      const childrenBefore = tree.getNodeChildrenFromKey('root');
      tree.setNodeOrderToStart('a');
      const childrenAfter = tree.getNodeChildrenFromKey('root');

      expect(childrenAfter[0]).toBe('a');
      expect(childrenBefore[0]).toBe('a');
    });

    it('setNodeOrderToEnd should be idempotent for last node', () => {
      const childrenBefore = tree.getNodeChildrenFromKey('root');
      tree.setNodeOrderToEnd('c');
      const childrenAfter = tree.getNodeChildrenFromKey('root');

      expect(childrenAfter[childrenAfter.length - 1]).toBe('c');
      expect(childrenBefore[childrenBefore.length - 1]).toBe('c');
    });
  });

  describe('getAllDescendants', () => {
    it('should return all descendants', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('a', 'b', { name: 'B' });
      tree.createNode('a', 'c', { name: 'C' });
      tree.createNode('b', 'd', { name: 'D' });

      const descendants = tree.getAllDescendants('a');

      expect(descendants).toHaveLength(3);
      expect(descendants).toContain('b');
      expect(descendants).toContain('c');
      expect(descendants).toContain('d');
    });

    it('should return empty array for leaf node', () => {
      tree.createNode('root', 'leaf', { name: 'Leaf' });

      const descendants = tree.getAllDescendants('leaf');

      expect(descendants).toHaveLength(0);
    });

    it('should return empty array for non-existent node', () => {
      const descendants = tree.getAllDescendants('nonexistent');
      expect(descendants).toHaveLength(0);
    });
  });

  describe('sortChildrenByOrder', () => {
    it('should sort children according to tree order', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });
      tree.createNode('root', 'c', { name: 'C' });

      tree.setNodeOrderToStart('c');

      const sorted = tree.sortChildrenByOrder(['b', 'a', 'c'], 'root');

      expect(sorted[0]).toBe('c');
    });

    it('should filter out non-children', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });

      const sorted = tree.sortChildrenByOrder(
        ['a', 'nonexistent', 'b'],
        'root',
      );

      expect(sorted).toEqual(['a', 'b']);
    });
  });

  describe('generateNodeKey', () => {
    it('should generate unique keys', () => {
      const key1 = tree.generateNodeKey();
      const key2 = tree.generateNodeKey();

      expect(key1).not.toBe(key2);
      expect(key1).toMatch(/^node-/);
      expect(key2).toMatch(/^node-/);
    });
  });

  describe('observe', () => {
    it('should call observer when tree structure changes', () => {
      const observer = vi.fn();
      tree.observe(observer);

      tree.createNode('root', 'node1', { name: 'Node 1' });

      expect(observer).toHaveBeenCalled();
    });

    it('should not call observer after unobserve', () => {
      const observer = vi.fn();
      tree.observe(observer);
      tree.unobserve(observer);

      tree.createNode('root', 'node1', { name: 'Node 1' });

      expect(observer).not.toHaveBeenCalled();
    });

    it('should support multiple observers', () => {
      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observe(observer1);
      tree.observe(observer2);

      tree.createNode('root', 'node1', { name: 'Node 1' });

      expect(observer1).toHaveBeenCalled();
      expect(observer2).toHaveBeenCalled();
    });

    it('should call observer on node move', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' });
      tree.createNode('root', 'parent2', { name: 'Parent 2' });
      tree.createNode('parent1', 'child', { name: 'Child' });

      const observer = vi.fn();
      tree.observe(observer);

      tree.moveChildToParent('child', 'parent2');

      expect(observer).toHaveBeenCalled();
    });

    it('should call observer on order change', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });

      const observer = vi.fn();
      tree.observe(observer);

      tree.setNodeOrderToStart('b');

      expect(observer).toHaveBeenCalled();
    });
  });

  describe('observeNode', () => {
    it('should call node observer when node value is updated', () => {
      tree.createNode('root', 'node1', { name: 'Original' });

      const observer = vi.fn();
      tree.observeNode('node1', observer);

      tree.updateNodeValue('node1', { name: 'Updated' });

      expect(observer).toHaveBeenCalled();
    });

    it('should not call node observer after unobserveNode', () => {
      tree.createNode('root', 'node1', { name: 'Original' });

      const observer = vi.fn();
      tree.observeNode('node1', observer);
      tree.unobserveNode('node1', observer);

      tree.updateNodeValue('node1', { name: 'Updated' });

      expect(observer).not.toHaveBeenCalled();
    });

    it('should support multiple observers on the same node', () => {
      tree.createNode('root', 'node1', { name: 'Original' });

      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeNode('node1', observer1);
      tree.observeNode('node1', observer2);

      tree.updateNodeValue('node1', { name: 'Updated' });

      expect(observer1).toHaveBeenCalled();
      expect(observer2).toHaveBeenCalled();
    });

    it('should only notify the specific node observer, not others', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });
      tree.createNode('root', 'node2', { name: 'Node 2' });

      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeNode('node1', observer1);
      tree.observeNode('node2', observer2);

      tree.updateNodeValue('node1', { name: 'Updated Node 1' });

      expect(observer1).toHaveBeenCalled();
      expect(observer2).not.toHaveBeenCalled();
    });

    it('should notify node observer when node is created', () => {
      // Pre-register observer for a node that will be created
      const observer = vi.fn();
      tree.observeNode('future-node', observer);

      tree.createNode('root', 'future-node', { name: 'New Node' });

      expect(observer).toHaveBeenCalled();
    });

    it('should clean up observer set when last observer is removed', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });

      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeNode('node1', observer1);
      tree.observeNode('node1', observer2);

      tree.unobserveNode('node1', observer1);
      // One observer still registered - should still notify
      tree.updateNodeValue('node1', { name: 'Update 1' });
      expect(observer2).toHaveBeenCalledTimes(1);

      tree.unobserveNode('node1', observer2);
      // No observers - should not throw, just silently do nothing
      tree.updateNodeValue('node1', { name: 'Update 2' });
      expect(observer2).toHaveBeenCalledTimes(1); // Still just 1
    });

    it('should handle observing non-existent node gracefully', () => {
      const observer = vi.fn();

      // Should not throw
      expect(() => tree.observeNode('nonexistent', observer)).not.toThrow();
      expect(() => tree.unobserveNode('nonexistent', observer)).not.toThrow();
    });

    it('should notify on nested Y.Map changes', () => {
      // Create a tree with Y.Map values
      const structure = ydoc.getMap('nestedStructure') as Y.Map<Y.Map<string>>;
      const values = ydoc.getMap(
        'nestedValues',
      ) as Y.Map<Y.Map<unknown> | null>;
      const nestedTree = new Ytree<Y.Map<unknown> | null>(structure, values);

      const nodeValue = new Y.Map<unknown>();
      nodeValue.set('name', 'Original');
      nestedTree.createNode('root', 'node1', nodeValue);

      const observer = vi.fn();
      nestedTree.observeNode('node1', observer);

      // Modify nested property
      const storedValue = nestedTree.getNodeValueFromKey(
        'node1',
      ) as Y.Map<unknown>;
      storedValue.set('name', 'Updated');

      expect(observer).toHaveBeenCalled();
    });

    it('should notify when modifying deeply nested array item (document structure)', () => {
      // This test mimics the exact document structure:
      // values (Y.Map - Ytree observes this)
      //   └── nodeId (Y.Map - the "node value")
      //         └── 'type' (string)
      //         └── 'props' (Y.Map)
      //               └── 'stats' (Y.Array)
      //                     └── 0 (Y.Map)
      //                           └── 'value' (string)

      const structure = ydoc.getMap('docStructure') as Y.Map<Y.Map<string>>;
      const values = ydoc.getMap('docValues') as Y.Map<Y.Map<unknown> | null>;
      const docTree = new Ytree<Y.Map<unknown> | null>(structure, values);

      // Create the nested structure like the document does
      const statItem = new Y.Map<unknown>([
        ['value', '10K+'],
        ['label', 'Users'],
      ]);
      const statsArray = Y.Array.from([statItem]);
      const propsMap = new Y.Map<unknown>([['stats', statsArray]]);
      const nodeMap = new Y.Map<unknown>([
        ['type', 'Stats'],
        ['props', propsMap],
      ]);

      docTree.createNode('root', 'node1', nodeMap);

      const observer = vi.fn();
      docTree.observeNode('node1', observer);

      // Modify the deeply nested property: stats[0].value
      // Get the nested Y.Map via the stored structure
      const storedNode = docTree.getNodeValueFromKey('node1') as Y.Map<unknown>;
      const storedProps = storedNode.get('props') as Y.Map<unknown>;
      const storedStats = storedProps.get('stats') as Y.Array<Y.Map<unknown>>;
      const storedStatItem = storedStats.get(0);
      storedStatItem.set('value', '20K+');

      // The observer should be notified
      expect(observer).toHaveBeenCalled();
    });

    it('should notify when node value set separately from tree.createNode (document pattern)', () => {
      // The document uses this pattern:
      // 1. tree.createNode(parentId, nodeId, null)  - passes null
      // 2. values.set(nodeId, nodeMap)  - sets the actual nodeMap separately
      //
      // This test verifies the observer works with this pattern

      const structure = ydoc.getMap('docStructure2') as Y.Map<Y.Map<string>>;
      const values = ydoc.getMap('docValues2') as Y.Map<Y.Map<unknown> | null>;
      const docTree = new Ytree<Y.Map<unknown> | null>(structure, values);

      // Step 1: Create node with null value (like document.addNode does)
      docTree.createNode('root', 'node1', null);

      // Step 2: Set the actual nodeMap separately (like document.addNode does)
      const statItem = new Y.Map<unknown>([
        ['value', '10K+'],
        ['label', 'Users'],
      ]);
      const statsArray = Y.Array.from([statItem]);
      const propsMap = new Y.Map<unknown>([['stats', statsArray]]);
      const nodeMap = new Y.Map<unknown>([
        ['type', 'Stats'],
        ['props', propsMap],
      ]);
      values.set('node1', nodeMap);

      // Register observer AFTER the node is fully set up
      const observer = vi.fn();
      docTree.observeNode('node1', observer);

      // Modify the deeply nested property: stats[0].value
      const storedNode = values.get('node1') as Y.Map<unknown>;
      const storedProps = storedNode.get('props') as Y.Map<unknown>;
      const storedStats = storedProps.get('stats') as Y.Array<Y.Map<unknown>>;
      const storedStatItem = storedStats.get(0);
      storedStatItem.set('value', '20K+');

      // The observer should be notified
      expect(observer).toHaveBeenCalled();
    });

    it('should notify when modifying array item via delete+insert (proxy pattern)', () => {
      // When proxy sets array[index] = value, it does delete(index) + insert(index, value)
      // This test verifies the observer is triggered for this pattern

      const structure = ydoc.getMap('docStructure3') as Y.Map<Y.Map<string>>;
      const values = ydoc.getMap('docValues3') as Y.Map<Y.Map<unknown> | null>;
      const docTree = new Ytree<Y.Map<unknown> | null>(structure, values);

      docTree.createNode('root', 'node1', null);

      const statItem = new Y.Map<unknown>([
        ['value', '10K+'],
        ['label', 'Users'],
      ]);
      const statsArray = Y.Array.from([statItem]);
      const propsMap = new Y.Map<unknown>([['stats', statsArray]]);
      const nodeMap = new Y.Map<unknown>([
        ['type', 'Stats'],
        ['props', propsMap],
      ]);
      values.set('node1', nodeMap);

      const observer = vi.fn();
      docTree.observeNode('node1', observer);

      // Simulate what the proxy does when setting array[0] = newValue
      // It deletes the old item and inserts a new one
      const storedNode = values.get('node1') as Y.Map<unknown>;
      const storedProps = storedNode.get('props') as Y.Map<unknown>;
      const storedStats = storedProps.get('stats') as Y.Array<Y.Map<unknown>>;

      ydoc.transact(() => {
        storedStats.delete(0, 1);
        const newStatItem = new Y.Map<unknown>([
          ['value', '20K+'],
          ['label', 'Users'],
        ]);
        storedStats.insert(0, [newStatItem]);
      });

      expect(observer).toHaveBeenCalled();
    });

    it('should handle transaction with multiple node changes', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });
      tree.createNode('root', 'node2', { name: 'Node 2' });

      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeNode('node1', observer1);
      tree.observeNode('node2', observer2);

      ydoc.transact(() => {
        tree.updateNodeValue('node1', { name: 'Updated 1' });
        tree.updateNodeValue('node2', { name: 'Updated 2' });
      });

      // Both should be notified (possibly in a single batch)
      expect(observer1).toHaveBeenCalled();
      expect(observer2).toHaveBeenCalled();
    });

    it('should remove observers when node is deleted', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });

      const observer = vi.fn();
      tree.observeNode('node1', observer);

      tree.deleteNode('node1');

      // Create a new node with the same key
      tree.createNode('root', 'node1', { name: 'New Node 1' });

      // Observer should have been cleaned up, so it shouldn't be called
      // for the new node creation (unless re-subscribed)
      observer.mockClear();
      tree.updateNodeValue('node1', { name: 'Updated' });

      expect(observer).not.toHaveBeenCalled();
    });

    it('should remove observers when node and descendants are deleted', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });
      tree.createNode('parent', 'child', { name: 'Child' });

      const parentObserver = vi.fn();
      const childObserver = vi.fn();
      tree.observeNode('parent', parentObserver);
      tree.observeNode('child', childObserver);

      tree.deleteNodeAndDescendants('parent');

      // Recreate nodes
      tree.createNode('root', 'parent', { name: 'New Parent' });
      tree.createNode('parent', 'child', { name: 'New Child' });

      parentObserver.mockClear();
      childObserver.mockClear();

      tree.updateNodeValue('parent', { name: 'Updated Parent' });
      tree.updateNodeValue('child', { name: 'Updated Child' });

      // Observers should have been cleaned up
      expect(parentObserver).not.toHaveBeenCalled();
      expect(childObserver).not.toHaveBeenCalled();
    });
  });

  describe('observeChildren', () => {
    it('should call children observer when child is added', () => {
      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.createNode('root', 'child1', { name: 'Child 1' });

      expect(observer).toHaveBeenCalled();
    });

    it('should call children observer when child is deleted', () => {
      tree.createNode('root', 'child1', { name: 'Child 1' });

      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.deleteNode('child1');

      expect(observer).toHaveBeenCalled();
    });

    it('should not call children observer after unobserveChildren', () => {
      const observer = vi.fn();
      tree.observeChildren('root', observer);
      tree.unobserveChildren('root', observer);

      tree.createNode('root', 'child1', { name: 'Child 1' });

      expect(observer).not.toHaveBeenCalled();
    });

    it('should support multiple observers on the same parent', () => {
      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeChildren('root', observer1);
      tree.observeChildren('root', observer2);

      tree.createNode('root', 'child1', { name: 'Child 1' });

      expect(observer1).toHaveBeenCalled();
      expect(observer2).toHaveBeenCalled();
    });

    it('should only notify the specific parent observer, not others', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' });
      tree.createNode('root', 'parent2', { name: 'Parent 2' });

      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeChildren('parent1', observer1);
      tree.observeChildren('parent2', observer2);

      tree.createNode('parent1', 'child', { name: 'Child' });

      expect(observer1).toHaveBeenCalled();
      expect(observer2).not.toHaveBeenCalled();
    });

    it('should call children observer when child order changes', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });
      tree.createNode('root', 'c', { name: 'C' });

      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.setNodeOrderToStart('c');

      expect(observer).toHaveBeenCalled();
    });

    it('should call both old and new parent observers when child is moved', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' });
      tree.createNode('root', 'parent2', { name: 'Parent 2' });
      tree.createNode('parent1', 'child', { name: 'Child' });

      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeChildren('parent1', observer1);
      tree.observeChildren('parent2', observer2);

      tree.moveChildToParent('child', 'parent2');

      expect(observer1).toHaveBeenCalled();
      expect(observer2).toHaveBeenCalled();
    });

    it('should handle observing non-existent parent gracefully', () => {
      const observer = vi.fn();

      // Should not throw
      expect(() => tree.observeChildren('nonexistent', observer)).not.toThrow();
      expect(() =>
        tree.unobserveChildren('nonexistent', observer),
      ).not.toThrow();
    });

    it('should clean up observer set when last observer is removed', () => {
      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeChildren('root', observer1);
      tree.observeChildren('root', observer2);

      tree.unobserveChildren('root', observer1);
      // One observer still registered
      tree.createNode('root', 'child1', { name: 'Child 1' });
      expect(observer2).toHaveBeenCalledTimes(1);

      tree.unobserveChildren('root', observer2);
      // No observers - should not throw
      tree.createNode('root', 'child2', { name: 'Child 2' });
      expect(observer2).toHaveBeenCalledTimes(1); // Still just 1
    });

    it('should notify on setNodeAfter reorder', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });

      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.setNodeAfter('a', 'b');

      expect(observer).toHaveBeenCalled();
    });

    it('should notify on setNodeBefore reorder', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });

      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.setNodeBefore('b', 'a');

      expect(observer).toHaveBeenCalled();
    });

    it('should notify on setNodeOrderToEnd', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });

      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.setNodeOrderToEnd('a');

      expect(observer).toHaveBeenCalled();
    });

    it('should handle transaction with multiple children changes', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' });
      tree.createNode('root', 'parent2', { name: 'Parent 2' });

      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree.observeChildren('parent1', observer1);
      tree.observeChildren('parent2', observer2);

      ydoc.transact(() => {
        tree.createNode('parent1', 'child1', { name: 'Child 1' });
        tree.createNode('parent2', 'child2', { name: 'Child 2' });
      });

      expect(observer1).toHaveBeenCalled();
      expect(observer2).toHaveBeenCalled();
    });

    it('should not notify children observer when node value changes', () => {
      tree.createNode('root', 'child1', { name: 'Child 1' });

      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.updateNodeValue('child1', { name: 'Updated' });

      expect(observer).not.toHaveBeenCalled();
    });

    it('should notify when deleteNodeAndDescendants removes children', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });
      tree.createNode('parent', 'child1', { name: 'Child 1' });
      tree.createNode('parent', 'child2', { name: 'Child 2' });

      const rootObserver = vi.fn();
      const parentObserver = vi.fn();
      tree.observeChildren('root', rootObserver);
      tree.observeChildren('parent', parentObserver);

      tree.deleteNodeAndDescendants('parent');

      // Root's children changed (parent was removed)
      expect(rootObserver).toHaveBeenCalled();
      // Parent's observer should also be called for the children deletion
      expect(parentObserver).toHaveBeenCalled();
    });

    it('should work correctly with pre-registered observer before children exist', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });

      const observer = vi.fn();
      tree.observeChildren('parent', observer);

      // No children yet, observer registered
      expect(observer).not.toHaveBeenCalled();

      // Now add a child
      tree.createNode('parent', 'child', { name: 'Child' });

      expect(observer).toHaveBeenCalled();
    });

    it('should handle rapid add/remove operations', () => {
      const observer = vi.fn();
      tree.observeChildren('root', observer);

      tree.createNode('root', 'temp1', { name: 'Temp 1' });
      tree.createNode('root', 'temp2', { name: 'Temp 2' });
      tree.deleteNode('temp1');
      tree.createNode('root', 'temp3', { name: 'Temp 3' });
      tree.deleteNode('temp2');

      // Should have been called for each operation
      expect(observer.mock.calls.length).toBeGreaterThanOrEqual(4);
    });

    it('should isolate children observers from node observers', () => {
      tree.createNode('root', 'node1', { name: 'Node 1' });

      const childrenObserver = vi.fn();
      const nodeObserver = vi.fn();
      tree.observeChildren('root', childrenObserver);
      tree.observeNode('node1', nodeObserver);

      // Update node value - should only trigger node observer
      tree.updateNodeValue('node1', { name: 'Updated' });
      expect(nodeObserver).toHaveBeenCalled();
      expect(childrenObserver).not.toHaveBeenCalled();

      nodeObserver.mockClear();
      childrenObserver.mockClear();

      // Add new child - should only trigger children observer
      tree.createNode('root', 'node2', { name: 'Node 2' });
      expect(childrenObserver).toHaveBeenCalled();
      expect(nodeObserver).not.toHaveBeenCalled();
    });
  });

  describe('Yjs synchronization', () => {
    it('should sync between two YTreeOptimized instances on same Y.Doc', () => {
      const structure = ydoc.getMap('sharedStructure') as Y.Map<Y.Map<string>>;
      const values = ydoc.getMap('sharedValues') as Y.Map<{
        name: string;
      } | null>;

      const tree1 = new Ytree<{ name: string }>(structure, values);
      const tree2 = new Ytree<{ name: string }>(structure, values);

      tree1.createNode('root', 'node1', { name: 'From Tree 1' });

      expect(tree2.hasNode('node1')).toBe(true);
      expect(tree2.getNodeValueFromKey('node1')).toEqual({
        name: 'From Tree 1',
      });
    });

    it('should sync changes between two Y.Docs', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);
      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      tree1.createNode('root', 'node1', { name: 'Node 1' });

      // Simulate sync
      const update = Y.encodeStateAsUpdate(doc1);
      Y.applyUpdate(doc2, update);

      expect(tree2.hasNode('node1')).toBe(true);
      expect(tree2.getNodeValueFromKey('node1')).toEqual({ name: 'Node 1' });
    });

    it('should sync order changes between two Y.Docs', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'a', { name: 'A' });
      tree1.createNode('root', 'b', { name: 'B' });
      tree1.createNode('root', 'c', { name: 'C' });

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Reorder on tree1
      tree1.setNodeOrderToStart('c');

      // Sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(tree2.getNodeChildrenFromKey('root')[0]).toBe('c');
    });

    it('should sync move operations between two Y.Docs', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'parent1', { name: 'Parent 1' });
      tree1.createNode('root', 'parent2', { name: 'Parent 2' });
      tree1.createNode('parent1', 'child', { name: 'Child' });

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Move on tree1
      tree1.moveChildToParent('child', 'parent2');

      // Sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(tree2.getNodeParentFromKey('child')).toBe('parent2');
      expect(tree2.getNodeChildrenFromKey('parent2')).toContain('child');
    });
  });

  describe('remote sync with observers', () => {
    it('should notify children observer when remote peer adds a child', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      // Initial sync to get root on tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Set up observer on tree2 (the receiving end)
      const observer = vi.fn();
      tree2.observeChildren('root', observer);

      // Add node on tree1 (remote)
      tree1.createNode('root', 'child1', { name: 'Child 1' });

      // Sync to tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(observer).toHaveBeenCalled();
      expect(tree2.getNodeChildrenFromKey('root')).toContain('child1');
    });

    it('should notify children observer when remote peer deletes a child', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'child1', { name: 'Child 1' });

      // Initial sync - tree2 must be created AFTER sync to have correct state
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));
      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Verify tree2 has the node
      expect(tree2.hasNode('child1')).toBe(true);

      // Set up observer on tree2
      const observer = vi.fn();
      tree2.observeChildren('root', observer);

      // Delete node on tree1 (remote)
      tree1.deleteNode('child1');

      // Sync to tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(observer).toHaveBeenCalled();
      expect(tree2.getNodeChildrenFromKey('root')).not.toContain('child1');
    });
    it('should notify both parent observers when remote peer moves a child', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'parent1', { name: 'Parent 1' });
      tree1.createNode('root', 'parent2', { name: 'Parent 2' });
      tree1.createNode('parent1', 'child', { name: 'Child' });

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Set up observers on tree2
      const observer1 = vi.fn();
      const observer2 = vi.fn();
      tree2.observeChildren('parent1', observer1);
      tree2.observeChildren('parent2', observer2);

      // Move on tree1 (remote)
      tree1.moveChildToParent('child', 'parent2');

      // Sync to tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(observer1).toHaveBeenCalled(); // Old parent notified
      expect(observer2).toHaveBeenCalled(); // New parent notified
      expect(tree2.getNodeChildrenFromKey('parent1')).not.toContain('child');
      expect(tree2.getNodeChildrenFromKey('parent2')).toContain('child');
    });

    it('should notify children observer when remote peer reorders children', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'a', { name: 'A' });
      tree1.createNode('root', 'b', { name: 'B' });
      tree1.createNode('root', 'c', { name: 'C' });

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Set up observer on tree2
      const observer = vi.fn();
      tree2.observeChildren('root', observer);

      // Reorder on tree1 (remote)
      tree1.setNodeOrderToStart('c');

      // Sync to tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(observer).toHaveBeenCalled();
      expect(tree2.getNodeChildrenFromKey('root')[0]).toBe('c');
    });

    it('should notify node observer when remote peer updates node value', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'node1', { name: 'Original' });

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Set up observer on tree2
      const observer = vi.fn();
      tree2.observeNode('node1', observer);

      // Update on tree1 (remote)
      tree1.updateNodeValue('node1', { name: 'Updated' });

      // Sync to tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(observer).toHaveBeenCalled();
      expect(tree2.getNodeValueFromKey('node1')).toEqual({ name: 'Updated' });
    });

    it('should clean up node observers when remote peer deletes node', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'node1', { name: 'Node 1' });

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Set up observer on tree2
      const observer = vi.fn();
      tree2.observeNode('node1', observer);

      // Delete on tree1 (remote)
      tree1.deleteNode('node1');

      // Sync to tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      // Observer should have been cleaned up
      // Recreate node and update - observer should not be called
      tree1.createNode('root', 'node1', { name: 'New Node 1' });
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      observer.mockClear();

      tree1.updateNodeValue('node1', { name: 'Updated' });
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(observer).not.toHaveBeenCalled();
    });

    it('should handle remote deleteNodeAndDescendants correctly', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      tree1.createNode('root', 'parent', { name: 'Parent' });
      tree1.createNode('parent', 'child1', { name: 'Child 1' });
      tree1.createNode('parent', 'child2', { name: 'Child 2' });

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Set up observers on tree2
      const rootObserver = vi.fn();
      const parentObserver = vi.fn();
      const child1Observer = vi.fn();
      tree2.observeChildren('root', rootObserver);
      tree2.observeChildren('parent', parentObserver);
      tree2.observeNode('child1', child1Observer);

      // Delete on tree1 (remote)
      tree1.deleteNodeAndDescendants('parent');

      // Sync to tree2
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      expect(rootObserver).toHaveBeenCalled(); // Root lost 'parent'
      expect(tree2.hasNode('parent')).toBe(false);
      expect(tree2.hasNode('child1')).toBe(false);
      expect(tree2.hasNode('child2')).toBe(false);
    });

    it('should maintain parent cache correctly across remote syncs', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      // Initial sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);

      // Create nodes on tree1
      tree1.createNode('root', 'parent', { name: 'Parent' });
      tree1.createNode('parent', 'child', { name: 'Child' });

      // Sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      // Verify tree2's parent cache is correct
      expect(tree2.getNodeParentFromKey('child')).toBe('parent');
      expect(tree2.getNodeParentFromKey('parent')).toBe('root');

      // Move on tree1
      tree1.createNode('root', 'newParent', { name: 'New Parent' });
      tree1.moveChildToParent('child', 'newParent');

      // Sync
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));

      // Verify tree2's parent cache is updated
      expect(tree2.getNodeParentFromKey('child')).toBe('newParent');
    });

    it('should handle concurrent operations from multiple peers', () => {
      const doc1 = new Y.Doc();
      const doc2 = new Y.Doc();
      const doc3 = new Y.Doc();

      const structure1 = doc1.getMap('structure') as Y.Map<Y.Map<string>>;
      const values1 = doc1.getMap('values') as Y.Map<{ name: string } | null>;
      const structure2 = doc2.getMap('structure') as Y.Map<Y.Map<string>>;
      const values2 = doc2.getMap('values') as Y.Map<{ name: string } | null>;
      const structure3 = doc3.getMap('structure') as Y.Map<Y.Map<string>>;
      const values3 = doc3.getMap('values') as Y.Map<{ name: string } | null>;

      const tree1 = new Ytree<{ name: string }>(structure1, values1);

      // Initial sync to all
      Y.applyUpdate(doc2, Y.encodeStateAsUpdate(doc1));
      Y.applyUpdate(doc3, Y.encodeStateAsUpdate(doc1));

      const tree2 = new Ytree<{ name: string }>(structure2, values2);
      const tree3 = new Ytree<{ name: string }>(structure3, values3);

      // Set up observer on tree3
      const observer = vi.fn();
      tree3.observeChildren('root', observer);

      // Concurrent adds from tree1 and tree2
      tree1.createNode('root', 'from-tree1', { name: 'From Tree 1' });
      tree2.createNode('root', 'from-tree2', { name: 'From Tree 2' });

      // Sync tree1 to tree3
      Y.applyUpdate(doc3, Y.encodeStateAsUpdate(doc1));

      // Sync tree2 to tree3
      Y.applyUpdate(doc3, Y.encodeStateAsUpdate(doc2));

      // Observer should have been called for both additions
      expect(observer.mock.calls.length).toBeGreaterThanOrEqual(2);

      // Both nodes should exist
      expect(tree3.hasNode('from-tree1')).toBe(true);
      expect(tree3.hasNode('from-tree2')).toBe(true);
    });
  });

  describe('root node behavior', () => {
    it('children of root should list root as parent', () => {
      tree.createNode('root', 'child', { name: 'Child' });
      expect(tree.getNodeParentFromKey('child')).toBe('root');
    });

    it('root children should be retrievable', () => {
      tree.createNode('root', 'child1', { name: 'Child 1' });
      tree.createNode('root', 'child2', { name: 'Child 2' });

      const children = tree.getNodeChildrenFromKey('root');
      expect(children).toContain('child1');
      expect(children).toContain('child2');
    });
  });

  describe('transaction support', () => {
    it('should handle nested node creation within transaction', () => {
      ydoc.transact(() => {
        tree.createNode('root', 'stack', { name: 'Stack' });
        tree.createNode('stack', 'slot', { name: 'Slot' });
        tree.createNode('slot', 'text1', { name: 'Text 1' });
        tree.createNode('slot', 'text2', { name: 'Text 2' });
      });

      expect(tree.getNodeChildrenFromKey('root')).toEqual(['stack']);
      expect(tree.getNodeChildrenFromKey('stack')).toEqual(['slot']);
      expect(tree.getNodeChildrenFromKey('slot')).toEqual(['text1', 'text2']);
    });

    it('should maintain order within transaction', () => {
      ydoc.transact(() => {
        tree.createNode('root', 'a', { name: 'A' });
        tree.createNode('root', 'b', { name: 'B' });
        tree.createNode('root', 'c', { name: 'C' });
      });

      const children = tree.getNodeChildrenFromKey('root');
      expect(children).toEqual(['a', 'b', 'c']);
    });

    it('should handle complex operations within single transaction', () => {
      tree.createNode('root', 'parent', { name: 'Parent' });

      ydoc.transact(() => {
        tree.createNode('parent', 'child1', { name: 'Child 1' });
        tree.createNode('parent', 'child2', { name: 'Child 2' });
        tree.createNode('parent', 'child3', { name: 'Child 3' });
        tree.setNodeOrderToStart('child3');
      });

      const children = tree.getNodeChildrenFromKey('parent');
      expect(children[0]).toBe('child3');
    });
  });

  describe('incremental updates (performance characteristics)', () => {
    it('should only mark affected parent as dirty on add', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' });
      tree.createNode('root', 'parent2', { name: 'Parent 2' });

      // Populate caches
      tree.getNodeChildrenFromKey('parent1');
      tree.getNodeChildrenFromKey('parent2');

      // Add to parent1 - only parent1 should need re-sort
      tree.createNode('parent1', 'child', { name: 'Child' });

      // parent2's cached children should still be valid
      const parent2Children = tree.getNodeChildrenFromKey('parent2');
      expect(parent2Children).toEqual([]);
    });

    it('should only mark affected parents as dirty on move', () => {
      tree.createNode('root', 'parent1', { name: 'Parent 1' });
      tree.createNode('root', 'parent2', { name: 'Parent 2' });
      tree.createNode('root', 'parent3', { name: 'Parent 3' });
      tree.createNode('parent1', 'child', { name: 'Child' });

      // Populate all caches
      tree.getNodeChildrenFromKey('parent1');
      tree.getNodeChildrenFromKey('parent2');
      tree.getNodeChildrenFromKey('parent3');

      // Move from parent1 to parent2 - parent3 should be unaffected
      tree.moveChildToParent('child', 'parent2');

      expect(tree.getNodeChildrenFromKey('parent1')).toEqual([]);
      expect(tree.getNodeChildrenFromKey('parent2')).toEqual(['child']);
      expect(tree.getNodeChildrenFromKey('parent3')).toEqual([]);
    });
  });

  describe('edge cases', () => {
    it('should handle empty tree queries', () => {
      expect(tree.getNodeChildrenFromKey('root')).toEqual([]);
      expect(tree.getAllDescendants('root')).toEqual([]);
    });

    it('should handle null values', () => {
      tree.createNode('root', 'node1', null);
      expect(tree.getNodeValueFromKey('node1')).toBeNull();
    });

    it('should handle deep nesting', () => {
      let parentKey = 'root';
      for (let i = 0; i < 10; i++) {
        const nodeKey = `level-${i}`;
        tree.createNode(parentKey, nodeKey, { name: `Level ${i}` });
        parentKey = nodeKey;
      }

      expect(tree.hasNode('level-9')).toBe(true);
      expect(tree.getNodeParentFromKey('level-9')).toBe('level-8');

      const descendants = tree.getAllDescendants('root');
      expect(descendants).toHaveLength(10);
    });

    it('should handle wide tree', () => {
      for (let i = 0; i < 100; i++) {
        tree.createNode('root', `node-${i}`, { name: `Node ${i}` });
      }

      const children = tree.getNodeChildrenFromKey('root');
      expect(children).toHaveLength(100);

      // Verify order is maintained
      for (let i = 0; i < 100; i++) {
        expect(children[i]).toBe(`node-${i}`);
      }
    });

    it('should handle rapid reordering', () => {
      tree.createNode('root', 'a', { name: 'A' });
      tree.createNode('root', 'b', { name: 'B' });
      tree.createNode('root', 'c', { name: 'C' });

      // Multiple reorders
      tree.setNodeOrderToStart('c');
      tree.setNodeOrderToEnd('c');
      tree.setNodeAfter('a', 'b');
      tree.setNodeBefore('a', 'c');

      // Should not throw and should have valid order
      const children = tree.getNodeChildrenFromKey('root');
      expect(children).toHaveLength(3);
      expect(new Set(children)).toEqual(new Set(['a', 'b', 'c']));
    });
  });
});
