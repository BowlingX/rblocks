import { generateKeyBetween } from 'fractional-indexing';
import * as Y from 'yjs';

type TreeObserver = () => void;

/**
 * Optimized CRDT Tree following https://madebyevan.com/algos/crdt-mutable-tree-hierarchy/
 */
export class YTreeOptimized<T = unknown> {
  readonly #structure: Y.Map<Y.Map<string>>;
  readonly #values: Y.Map<T | null>;

  #sortedChildrenCache: Map<string, string[]> = new Map();

  // Local cache of node → parent relationships for handling remote deletes
  #parentCache: Map<string, string> = new Map();

  // Local cache of parent → children for O(1) child lookup
  #childrenIndex: Map<string, Set<string>> = new Map();

  readonly #rootId: string;
  #structureObservers: Set<TreeObserver> = new Set();
  #childrenObservers: Map<string, Set<TreeObserver>> = new Map();

  // Per-node observers (callbacks only, no per-node Y.Map observers)
  #nodeObservers: Map<string, Set<TreeObserver>> = new Map();

  constructor(
    structure: Y.Map<Y.Map<string>>,
    values: Y.Map<T | null>,
    rootId = 'root',
  ) {
    this.#structure = structure;
    this.#values = values;
    this.#rootId = rootId;

    if (!this.#structure.has(rootId)) {
      const rootNode = new Y.Map<string>();
      rootNode.set('parentKey', '');
      rootNode.set('orderIndex', generateKeyBetween(null, null));
      this.#structure.set(rootId, rootNode);
      this.#values.set(rootId, null);
    }

    // Initialize caches from existing structure
    // This is critical for late-joining peers that receive synced data
    this.#structure.forEach((nodeMap, nodeKey) => {
      const parentKey = nodeMap.get('parentKey');
      if (parentKey) {
        this.#parentCache.set(nodeKey, parentKey);
        this.#addToChildrenIndex(parentKey, nodeKey);
      }
    });

    // Single observer on structure for structural changes
    this.#structure.observeDeep((events) => {
      // Update caches and extract affected parents BEFORE notifying
      const affectedParents = this.#processStructureEvents(events);

      // Invalidate sorted children cache only for affected parents
      for (const parentKey of affectedParents) {
        this.#sortedChildrenCache.delete(parentKey);
      }

      this.#notifyStructureObservers();

      for (const parentKey of affectedParents) {
        this.#notifyChildrenObservers(parentKey);
      }
    });

    // Single observer on values for all node value changes
    this.#values.observeDeep((events) => {
      const changedNodeIds = this.#extractChangedNodeIds(events);
      for (const nodeId of changedNodeIds) {
        this.#notifyNodeObservers(nodeId);
      }
    });
  }

  // ==========================================================================
  // Children index helpers
  // ==========================================================================

  #addToChildrenIndex(parentKey: string, childKey: string): void {
    let children = this.#childrenIndex.get(parentKey);
    if (!children) {
      children = new Set();
      this.#childrenIndex.set(parentKey, children);
    }
    children.add(childKey);
  }

  #removeFromChildrenIndex(parentKey: string, childKey: string): void {
    const children = this.#childrenIndex.get(parentKey);
    if (children) {
      children.delete(childKey);
      if (children.size === 0) {
        this.#childrenIndex.delete(parentKey);
      }
    }
  }

  #processStructureEvents(
    events: Y.YEvent<Y.Map<Y.Map<string>>>[],
  ): Set<string> {
    const affectedParents = new Set<string>();

    for (const event of events) {
      if (event.target === this.#structure) {
        // Top-level changes on structure map
        for (const [nodeKey, change] of event.changes.keys) {
          if (change.action === 'add') {
            // New node added - update caches and notify parent
            const nodeMap = this.#structure.get(nodeKey);
            const parentKey = nodeMap?.get('parentKey');
            if (parentKey) {
              this.#parentCache.set(nodeKey, parentKey);
              this.#addToChildrenIndex(parentKey, nodeKey);
              affectedParents.add(parentKey);
            }
          } else if (change.action === 'delete') {
            // Node deleted - use cache to find parent, then clean up
            const parentKey = this.#parentCache.get(nodeKey);
            if (parentKey) {
              affectedParents.add(parentKey);
              this.#removeFromChildrenIndex(parentKey, nodeKey);
            }
            this.#parentCache.delete(nodeKey);
            this.#childrenIndex.delete(nodeKey);
            // Clean up observers for deleted node
            this.#nodeObservers.delete(nodeKey);
            this.#childrenObservers.delete(nodeKey);
          }
        }
      } else {
        // Nested change (parentKey or orderIndex changed on a node)
        const path = event.path;
        if (path.length === 1 && typeof path[0] === 'string') {
          const nodeKey = path[0];

          for (const [key, change] of event.changes.keys) {
            if (key === 'parentKey') {
              // Parent changed (move operation)
              const oldParent = change.oldValue as string | undefined;
              if (oldParent) {
                affectedParents.add(oldParent);
                this.#removeFromChildrenIndex(oldParent, nodeKey);
              }

              const nodeMap = this.#structure.get(nodeKey);
              const newParent = nodeMap?.get('parentKey');
              if (newParent) {
                affectedParents.add(newParent);
                this.#parentCache.set(nodeKey, newParent);
                this.#addToChildrenIndex(newParent, nodeKey);
              }
            } else if (key === 'orderIndex') {
              // Order changed - notify parent
              const parentKey = this.#parentCache.get(nodeKey);
              if (parentKey) {
                affectedParents.add(parentKey);
              }
            }
          }
        }
      }
    }

    return affectedParents;
  }

  // ==========================================================================
  // Event processing - extract affected node IDs from Y.js events
  // ==========================================================================

  #extractChangedNodeIds(events: Y.YEvent<Y.Map<T | null>>[]): Set<string> {
    const changedNodeIds = new Set<string>();

    for (const event of events) {
      // Top-level changes on the values map (node added/removed)
      if (event.target === this.#values) {
        // Keys changed at the root level are node IDs
        for (const [key] of event.changes.keys) {
          changedNodeIds.add(key);
        }
      } else {
        // Nested changes - walk up to find the node ID
        const path = event.path;
        if (path.length > 0 && typeof path[0] === 'string') {
          changedNodeIds.add(path[0]);
        }
      }
    }

    return changedNodeIds;
  }

  // ==========================================================================
  // Public accessors
  // ==========================================================================

  get structureMap(): Y.Map<Y.Map<string>> {
    return this.#structure;
  }

  get valuesMap(): Y.Map<T | null> {
    return this.#values;
  }

  // ==========================================================================
  // Read operations
  // ==========================================================================

  generateNodeKey(): string {
    return `node-${crypto.randomUUID()}`;
  }

  getNodeValueFromKey(key: string): T | null {
    return this.#values.get(key) ?? null;
  }

  getNodeChildrenFromKey(key: string): string[] {
    const cached = this.#sortedChildrenCache.get(key);
    if (cached !== undefined) {
      return cached;
    }

    const childSet = this.#childrenIndex.get(key);
    if (!childSet || childSet.size === 0) {
      this.#sortedChildrenCache.set(key, []);
      return [];
    }

    const children: Array<{ key: string; order: string }> = [];
    for (const childKey of childSet) {
      const nodeMap = this.#structure.get(childKey);
      children.push({
        key: childKey,
        order: nodeMap?.get('orderIndex') ?? 'a0',
      });
    }

    children.sort((a, b) => {
      if (a.order < b.order) return -1;
      if (a.order > b.order) return 1;
      return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    });

    const sorted = children.map((c) => c.key);
    this.#sortedChildrenCache.set(key, sorted);

    return sorted;
  }

  getNodeParentFromKey(key: string): string | null {
    const nodeMap = this.#structure.get(key);
    const parentKey = nodeMap?.get('parentKey');
    return parentKey && parentKey !== '' ? parentKey : null;
  }

  getAllDescendants(key: string, result: string[] = []): string[] {
    const children = this.getNodeChildrenFromKey(key);
    for (const childKey of children) {
      result.push(childKey);
      this.getAllDescendants(childKey, result);
    }
    return result;
  }

  sortChildrenByOrder(childKeys: string[], parentKey: string): string[] {
    const orderedChildren = this.getNodeChildrenFromKey(parentKey);
    const childSet = new Set(childKeys);
    return orderedChildren.filter((key) => childSet.has(key));
  }

  hasNode(key: string): boolean {
    return this.#structure.has(key);
  }

  getRootId(): string {
    return this.#rootId;
  }

  // ==========================================================================
  // Write operations
  // ==========================================================================

  createNode(parentKey: string, nodeKey: string, value: T | null): void {
    if (this.#structure.has(nodeKey)) {
      throw new Error(`Node ${nodeKey} already exists`);
    }

    if (parentKey !== this.#rootId && !this.#structure.has(parentKey)) {
      throw new Error(`Parent ${parentKey} does not exist`);
    }

    // Use children index to find highest order among siblings
    const siblingSet = this.#childrenIndex.get(parentKey);
    let highestOrder: string | null = null;

    if (siblingSet) {
      for (const siblingKey of siblingSet) {
        const siblingMap = this.#structure.get(siblingKey);
        const order = siblingMap?.get('orderIndex');
        if (order && (highestOrder === null || order > highestOrder)) {
          highestOrder = order;
        }
      }
    }

    const orderIndex = generateKeyBetween(highestOrder, null);

    // Update local caches immediately (before Y.js observer fires)
    // This ensures correct behavior within transactions
    this.#parentCache.set(nodeKey, parentKey);
    this.#addToChildrenIndex(parentKey, nodeKey);
    // Invalidate sorted cache for this parent
    this.#sortedChildrenCache.delete(parentKey);

    const nodeYMap = new Y.Map<string>();
    nodeYMap.set('parentKey', parentKey);
    nodeYMap.set('orderIndex', orderIndex);
    this.#structure.set(nodeKey, nodeYMap);
    this.#values.set(nodeKey, value);
  }

  updateNodeValue(key: string, value: T | null): void {
    if (!this.#structure.has(key)) {
      throw new Error(`Node ${key} does not exist`);
    }
    this.#values.set(key, value);
  }

  deleteNode(key: string): void {
    if (key === this.#rootId) {
      throw new Error('Cannot delete root node');
    }

    // Capture parent before deletion for observer notification
    const nodeMap = this.#structure.get(key);
    const parentKey = nodeMap?.get('parentKey');

    this.#nodeObservers.delete(key);
    this.#structure.delete(key);
    this.#values.delete(key);

    // Manually notify children observers since Y.js delete event
    // may not preserve the old parentKey
    if (parentKey) {
      this.#notifyChildrenObservers(parentKey);
    }
  }

  deleteNodeAndDescendants(key: string): void {
    if (key === this.#rootId) {
      throw new Error('Cannot delete root node');
    }

    // Capture parent before deletion for observer notification
    const nodeMap = this.#structure.get(key);
    const parentKey = nodeMap?.get('parentKey');

    // Collect all parents that will be affected (need to notify their observers)
    const affectedParents = new Set<string>();
    if (parentKey) {
      affectedParents.add(parentKey);
    }

    const descendants = this.getAllDescendants(key);

    // The key itself is a parent to its children (if any)
    const keyChildren = this.getNodeChildrenFromKey(key);
    if (keyChildren.length > 0) {
      affectedParents.add(key);
    }

    // Each descendant that has children is also an affected parent
    for (const descendantKey of descendants) {
      const children = this.getNodeChildrenFromKey(descendantKey);
      if (children.length > 0) {
        affectedParents.add(descendantKey);
      }
    }

    // Notify BEFORE deleting observers, so observers can still be called
    for (const parent of affectedParents) {
      this.#notifyChildrenObservers(parent);
    }

    // Now delete descendants and clean up observers
    for (const descendant of descendants) {
      this.#nodeObservers.delete(descendant);
      this.#childrenObservers.delete(descendant);
      this.#structure.delete(descendant);
      this.#values.delete(descendant);
    }

    // Delete the node itself and clean up its observers
    this.#nodeObservers.delete(key);
    this.#childrenObservers.delete(key);
    this.#structure.delete(key);
    this.#values.delete(key);
  }

  moveChildToParent(childKey: string, newParentKey: string): void {
    if (childKey === this.#rootId) {
      throw new Error('Cannot move root node');
    }

    const childYMap = this.#structure.get(childKey);
    if (!childYMap) {
      throw new Error(`Node ${childKey} does not exist`);
    }

    let current: string | null = newParentKey;
    while (current) {
      if (current === childKey) {
        throw new Error('Cannot move node into its own descendant');
      }
      const currentMap = this.#structure.get(current);
      const parentKey = currentMap?.get('parentKey');
      current = parentKey && parentKey !== '' ? parentKey : null;
    }

    // Update local caches immediately for transaction support
    const oldParent = this.#parentCache.get(childKey);
    if (oldParent) {
      this.#removeFromChildrenIndex(oldParent, childKey);
      this.#sortedChildrenCache.delete(oldParent);
    }
    this.#parentCache.set(childKey, newParentKey);
    this.#addToChildrenIndex(newParentKey, childKey);
    this.#sortedChildrenCache.delete(newParentKey);

    childYMap.set('parentKey', newParentKey);
  }

  // ==========================================================================
  // Order operations
  // ==========================================================================

  setNodeOrderToStart(key: string): void {
    const nodeMap = this.#structure.get(key);
    if (!nodeMap) return;

    const parentKey = nodeMap.get('parentKey');
    if (!parentKey) return;

    const siblingSet = this.#childrenIndex.get(parentKey);
    if (!siblingSet) return;

    let firstOrder: string | null = null;
    let firstKey: string | null = null;

    for (const siblingKey of siblingSet) {
      const siblingMap = this.#structure.get(siblingKey);
      const order = siblingMap?.get('orderIndex') ?? 'a0';
      if (firstOrder === null || order < firstOrder) {
        firstOrder = order;
        firstKey = siblingKey;
      }
    }

    if (firstKey === key) return;

    const newOrderIndex = generateKeyBetween(null, firstOrder);
    // Invalidate sorted cache since order is changing
    this.#sortedChildrenCache.delete(parentKey);
    nodeMap.set('orderIndex', newOrderIndex);
  }

  setNodeOrderToEnd(key: string): void {
    const nodeMap = this.#structure.get(key);
    if (!nodeMap) return;

    const parentKey = nodeMap.get('parentKey');
    if (!parentKey) return;

    const siblingSet = this.#childrenIndex.get(parentKey);
    if (!siblingSet) return;

    let lastOrder: string | null = null;
    let lastKey: string | null = null;

    for (const siblingKey of siblingSet) {
      const siblingMap = this.#structure.get(siblingKey);
      const order = siblingMap?.get('orderIndex') ?? 'a0';
      if (lastOrder === null || order > lastOrder) {
        lastOrder = order;
        lastKey = siblingKey;
      }
    }

    if (lastKey === key) return;

    const newOrderIndex = generateKeyBetween(lastOrder, null);
    // Invalidate sorted cache since order is changing
    this.#sortedChildrenCache.delete(parentKey);
    nodeMap.set('orderIndex', newOrderIndex);
  }

  setNodeAfter(key: string, afterKey: string): void {
    const nodeMap = this.#structure.get(key);
    const afterMap = this.#structure.get(afterKey);
    if (!nodeMap || !afterMap) return;

    const nodeParent = nodeMap.get('parentKey');
    const afterParent = afterMap.get('parentKey');

    if (nodeParent !== afterParent) {
      throw new Error('Nodes must have the same parent');
    }

    if (!nodeParent) return;

    const afterOrderIndex = afterMap.get('orderIndex') ?? 'a0';
    const siblingSet = this.#childrenIndex.get(nodeParent);

    let nextOrder: string | null = null;

    if (siblingSet) {
      for (const siblingKey of siblingSet) {
        if (siblingKey === key) continue;
        const siblingMap = this.#structure.get(siblingKey);
        const order = siblingMap?.get('orderIndex') ?? 'a0';
        if (
          order > afterOrderIndex &&
          (nextOrder === null || order < nextOrder)
        ) {
          nextOrder = order;
        }
      }
    }

    const newOrderIndex = generateKeyBetween(afterOrderIndex, nextOrder);
    // Invalidate sorted cache since order is changing
    this.#sortedChildrenCache.delete(nodeParent);
    nodeMap.set('orderIndex', newOrderIndex);
  }

  setNodeBefore(key: string, beforeKey: string): void {
    const nodeMap = this.#structure.get(key);
    const beforeMap = this.#structure.get(beforeKey);
    if (!nodeMap || !beforeMap) return;

    const nodeParent = nodeMap.get('parentKey');
    const beforeParent = beforeMap.get('parentKey');

    if (nodeParent !== beforeParent) {
      throw new Error('Nodes must have the same parent');
    }

    if (!nodeParent) return;

    const beforeOrderIndex = beforeMap.get('orderIndex') ?? 'a0';
    const siblingSet = this.#childrenIndex.get(nodeParent);

    let prevOrder: string | null = null;

    if (siblingSet) {
      for (const siblingKey of siblingSet) {
        if (siblingKey === key) continue;
        const siblingMap = this.#structure.get(siblingKey);
        const order = siblingMap?.get('orderIndex') ?? 'a0';
        if (
          order < beforeOrderIndex &&
          (prevOrder === null || order > prevOrder)
        ) {
          prevOrder = order;
        }
      }
    }

    const newOrderIndex = generateKeyBetween(prevOrder, beforeOrderIndex);
    // Invalidate sorted cache since order is changing
    this.#sortedChildrenCache.delete(nodeParent);
    nodeMap.set('orderIndex', newOrderIndex);
  }

  // ==========================================================================
  // Observer pattern - Per-parent children
  // ==========================================================================

  /** Subscribe to changes in a specific parent's children list */
  observeChildren(parentKey: string, callback: TreeObserver): void {
    let observers = this.#childrenObservers.get(parentKey);
    if (!observers) {
      observers = new Set();
      this.#childrenObservers.set(parentKey, observers);
    }
    observers.add(callback);
  }

  /** Unsubscribe from changes in a specific parent's children list */
  unobserveChildren(parentKey: string, callback: TreeObserver): void {
    const observers = this.#childrenObservers.get(parentKey);
    if (observers) {
      observers.delete(callback);
      if (observers.size === 0) {
        this.#childrenObservers.delete(parentKey);
      }
    }
  }

  #notifyChildrenObservers(parentKey: string): void {
    const observers = this.#childrenObservers.get(parentKey);
    if (observers) {
      for (const observer of observers) {
        observer();
      }
    }
  }

  // ==========================================================================
  // Observer pattern - Structure
  // ==========================================================================

  observe(callback: TreeObserver): void {
    this.#structureObservers.add(callback);
  }

  unobserve(callback: TreeObserver): void {
    this.#structureObservers.delete(callback);
  }

  #notifyStructureObservers(): void {
    for (const observer of this.#structureObservers) {
      observer();
    }
  }

  // ==========================================================================
  // Observer pattern - Per-node values (lightweight, no per-node Y.js observers)
  // ==========================================================================

  /** Subscribe to changes for a specific node's value */
  observeNode(nodeKey: string, callback: TreeObserver): void {
    let observers = this.#nodeObservers.get(nodeKey);
    if (!observers) {
      observers = new Set();
      this.#nodeObservers.set(nodeKey, observers);
    }
    observers.add(callback);
  }

  /** Unsubscribe from changes for a specific node's value */
  unobserveNode(nodeKey: string, callback: TreeObserver): void {
    const observers = this.#nodeObservers.get(nodeKey);
    if (observers) {
      observers.delete(callback);
      if (observers.size === 0) {
        this.#nodeObservers.delete(nodeKey);
      }
    }
  }

  #notifyNodeObservers(nodeKey: string): void {
    const observers = this.#nodeObservers.get(nodeKey);
    if (observers) {
      for (const observer of observers) {
        observer();
      }
    }
  }
}
