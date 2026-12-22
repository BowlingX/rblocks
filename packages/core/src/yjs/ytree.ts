import { generateKeyBetween } from 'fractional-indexing'
import * as Y from 'yjs'

import { compareStrings } from '#utils/compare-strings.js'
import { addToSetMap, removeFromSetMap } from '#utils/set-map.js'

import { defineDisposeSymbols } from './dispose-symbol.js'
import { directChildKey, eventBranchKey } from './event-branch-key.js'

defineDisposeSymbols()

type TreeObserver = () => void
type Edge = 'start' | 'end'
type StructureEvent = Y.YEvent<Y.Map<Y.Map<string>>>

const REPAIR_ORIGIN = Symbol('ytree-repair')

function notifyAll(observers: Set<TreeObserver> | undefined) {
  if (!observers) return
  for (const observer of observers) observer()
}

const isBeyond = (edge: Edge, order: string, than: string) =>
  edge === 'start' ? order < than : order > than

/**
 * Optimized CRDT Tree following https://madebyevan.com/algos/crdt-mutable-tree-hierarchy/
 */
export class Ytree<T = unknown> {
  readonly #structure: Y.Map<Y.Map<string>>
  readonly #values: Y.Map<T | null>

  #sortedChildrenCache: Map<string, string[]> = new Map()

  // Local cache of node → parent relationships for handling remote deletes
  #parentCache: Map<string, string> = new Map()

  // Local cache of parent → children for O(1) child lookup
  #childrenIndex: Map<string, Set<string>> = new Map()

  readonly #rootId: string
  #structureObservers: Set<TreeObserver> = new Set()
  #childrenObservers: Map<string, Set<TreeObserver>> = new Map()

  // Per-node observers (callbacks only, no per-node Y.Map observers)
  #nodeObservers: Map<string, Set<TreeObserver>> = new Map()

  #destroyed = false

  readonly #onStructureChange = (events: StructureEvent[]) => {
    const affectedParents = this.#processStructureEvents(events)

    for (const parentKey of affectedParents) {
      this.#sortedChildrenCache.delete(parentKey)
    }
    this.#repairCycles(affectedParents)
    this.#removeOrphans(affectedParents)

    notifyAll(this.#structureObservers)

    for (const parentKey of affectedParents) {
      notifyAll(this.#childrenObservers.get(parentKey))
    }
  }

  readonly #onValuesChange = (events: Y.YEvent<Y.Map<T | null>>[]) => {
    for (const nodeId of this.#extractChangedNodeIds(events)) {
      notifyAll(this.#nodeObservers.get(nodeId))
    }
  }

  constructor(
    structure: Y.Map<Y.Map<string>>,
    values: Y.Map<T | null>,
    rootId = 'root',
  ) {
    this.#structure = structure
    this.#values = values
    this.#rootId = rootId

    if (!this.#entry(rootId)) {
      const rootNode = new Y.Map<string>()
      rootNode.set('parentKey', '')
      rootNode.set('orderIndex', generateKeyBetween(null, null))
      this.#structure.set(rootId, rootNode)
      this.#values.set(rootId, null)
    }

    // This is critical for late-joining peers that receive synced data
    this.#structure.forEach((_, nodeKey) => {
      const parentKey = this.#entry(nodeKey)?.get('parentKey')
      if (parentKey) {
        this.#parentCache.set(nodeKey, parentKey)
        addToSetMap(this.#childrenIndex, parentKey, nodeKey)
      }
    })

    this.#structure.observeDeep(this.#onStructureChange)
    this.#values.observeDeep(this.#onValuesChange)

    this.#repairCycles(this.#structure.keys())
    this.#removeOrphans(this.#childrenIndex.keys())
  }

  /** A peer can store anything under a key; whatever is no map is no node. */
  #entry(key: string) {
    const entry: unknown = this.#structure.get(key)
    return entry instanceof Y.Map ? (entry as Y.Map<string>) : undefined
  }

  #hasEntry(key: string) {
    return this.#entry(key) !== undefined
  }

  #assertLive() {
    if (this.#destroyed) {
      throw new Error('Ytree is destroyed')
    }
  }

  #processStructureEvents(events: StructureEvent[]) {
    const affected = new Set<string>()

    for (const event of events) {
      if (event.target === this.#structure) {
        for (const [nodeKey, { action }] of event.changes.keys) {
          if (action === 'delete') this.#forget(nodeKey, affected)
          else this.#reparent(nodeKey, this.#parentCache.get(nodeKey), affected)
        }
      } else {
        this.#applyNodeMapChanges(event, affected)
      }
    }

    return affected
  }

  #applyNodeMapChanges(event: StructureEvent, affected: Set<string>) {
    const nodeKey = directChildKey(this.#structure, event.target)
    if (!nodeKey) return
    for (const [key, change] of event.changes.keys) {
      if (key === 'parentKey') {
        this.#reparent(nodeKey, change.oldValue as string | undefined, affected)
      } else if (key === 'orderIndex') {
        const parentKey = this.#parentCache.get(nodeKey)
        if (parentKey) affected.add(parentKey)
      }
    }
  }

  #detach(
    nodeKey: string,
    parentKey: string | undefined,
    affected: Set<string>,
  ) {
    if (!parentKey) return
    affected.add(parentKey)
    removeFromSetMap(this.#childrenIndex, parentKey, nodeKey)
  }

  #forget(nodeKey: string, affected: Set<string>) {
    this.#detach(nodeKey, this.#parentCache.get(nodeKey), affected)
    this.#parentCache.delete(nodeKey)
    affected.add(nodeKey)
  }

  #reparent(
    nodeKey: string,
    oldParent: string | undefined,
    affected: Set<string>,
  ) {
    const newParent = this.#entry(nodeKey)?.get('parentKey')
    if (oldParent === newParent) {
      if (newParent) affected.add(newParent)
      return
    }
    this.#detach(nodeKey, oldParent, affected)
    if (newParent) {
      this.#parentCache.set(nodeKey, newParent)
      addToSetMap(this.#childrenIndex, newParent, nodeKey)
      affected.add(newParent)
    } else {
      this.#parentCache.delete(nodeKey)
    }
  }

  *#lineage(key: string): Generator<string> {
    const seen = new Set<string>()
    for (
      let current: string | null = key;
      current !== null && !seen.has(current);
      current = this.getNodeParentFromKey(current)
    ) {
      seen.add(current)
      yield current
    }
  }

  #cycleAbove(key: string) {
    const lineage = [...this.#lineage(key)]
    const top = this.getNodeParentFromKey(lineage.at(-1)!)
    const start = top === null ? -1 : lineage.indexOf(top)
    return start === -1 ? null : lineage.slice(start)
  }

  /**
   * Opposing concurrent moves merge into a parent cycle. Every peer re-attaches the cycle's
   * lowest key to the root (or detaches the root when the cycle runs through it), so their
   * repairs converge. Repairs use their own origin and stay off undo stacks.
   */
  #repairCycles(keys: Iterable<string>) {
    for (const key of keys) {
      const cycle = this.#cycleAbove(key)
      if (!cycle) continue
      const [nodeKey, parentKey] = cycle.includes(this.#rootId)
        ? [this.#rootId, '']
        : [cycle.toSorted()[0]!, this.#rootId]
      const nodeMap = this.#entry(nodeKey)
      if (!nodeMap || nodeMap.get('parentKey') === parentKey) continue
      this.#structure.doc?.transact(
        () => nodeMap.set('parentKey', parentKey),
        REPAIR_ORIGIN,
      )
    }
  }

  #wasDeleted(key: string) {
    return this.#structure._map.get(key)?.deleted === true
  }

  #deleteKeys(keys: Iterable<string>) {
    for (const key of keys) {
      this.#structure.delete(key)
      this.#values.delete(key)
    }
  }

  /**
   * A node added or moved under a node a peer deleted concurrently outlives its parent. Every
   * peer deletes it with its subtree, as the delete intended; a parent not received yet keeps
   * its children.
   */
  #removeOrphans(parentKeys: Iterable<string>) {
    const orphans = [...parentKeys]
      .filter((key) => this.#wasDeleted(key))
      .flatMap((key) => Array.from(this.#childrenIndex.get(key) ?? []))
    if (orphans.length === 0) return
    this.#structure.doc?.transact(() => {
      for (const key of orphans) {
        this.#deleteKeys([key, ...this.getAllDescendants(key)])
      }
    }, REPAIR_ORIGIN)
  }

  // Richtext fragment edits render via editor bindings and must not notify
  // node subscribers; events on the fragment itself still do (the
  // empty-field placeholder swap depends on that).
  #isInsideRichTextFragment(target: Y.AbstractType<unknown>) {
    let cursor = target.parent
    while (cursor !== null && cursor !== this.#values) {
      if (cursor instanceof Y.XmlFragment) return true
      cursor = cursor.parent
    }
    return false
  }

  #extractChangedNodeIds(events: Y.YEvent<Y.Map<T | null>>[]) {
    const changedNodeIds = new Set<string>()

    for (const event of events) {
      if (event.target === this.#values) {
        for (const [key] of event.changes.keys) {
          changedNodeIds.add(key)
        }
      } else {
        const target = event.target as unknown as Y.AbstractType<unknown>
        if (this.#isInsideRichTextFragment(target)) continue
        const nodeKey = eventBranchKey(this.#values, target)
        if (nodeKey) {
          changedNodeIds.add(nodeKey)
        }
      }
    }

    return changedNodeIds
  }

  get structureMap() {
    return this.#structure
  }

  get valuesMap() {
    return this.#values
  }

  generateNodeKey() {
    return `node-${crypto.randomUUID()}`
  }

  getNodeValueFromKey(key: string) {
    return this.#values.get(key) ?? null
  }

  getNodeChildrenFromKey(key: string) {
    const cached = this.#sortedChildrenCache.get(key)
    if (cached !== undefined) {
      return cached
    }

    const childSet = this.#childrenIndex.get(key)
    if (!childSet || childSet.size === 0) {
      this.#sortedChildrenCache.set(key, [])
      return []
    }

    const children: Array<{ key: string; order: string }> = []
    for (const childKey of childSet) {
      const nodeMap = this.#entry(childKey)
      children.push({
        key: childKey,
        order: nodeMap?.get('orderIndex') ?? 'a0',
      })
    }

    children.sort(
      (a, b) =>
        compareStrings(a.order, b.order) || compareStrings(a.key, b.key),
    )

    const sorted = children.map((c) => c.key)
    this.#sortedChildrenCache.set(key, sorted)

    return sorted
  }

  getNodeParentFromKey(key: string) {
    const nodeMap = this.#entry(key)
    const parentKey = nodeMap?.get('parentKey')
    return parentKey && parentKey !== '' ? parentKey : null
  }

  *#descendants(key: string, seen: Set<string>): Generator<string> {
    for (const childKey of this.getNodeChildrenFromKey(key)) {
      if (seen.has(childKey)) continue
      seen.add(childKey)
      yield childKey
      yield* this.#descendants(childKey, seen)
    }
  }

  getAllDescendants(key: string) {
    return [...this.#descendants(key, new Set([key]))]
  }

  sortChildrenByOrder(childKeys: string[], parentKey: string) {
    const orderedChildren = this.getNodeChildrenFromKey(parentKey)
    const childSet = new Set(childKeys)
    return orderedChildren.filter((key) => childSet.has(key))
  }

  hasNode(key: string) {
    return this.#hasEntry(key)
  }

  getRootId() {
    return this.#rootId
  }

  createNode(parentKey: string, nodeKey: string, value: T | null) {
    this.#assertLive()
    if (this.#hasEntry(nodeKey)) {
      throw new Error(`Node ${nodeKey} already exists`)
    }

    if (parentKey !== this.#rootId && !this.#hasEntry(parentKey)) {
      throw new Error(`Parent ${parentKey} does not exist`)
    }

    const orderIndex = generateKeyBetween(
      this.#boundarySibling(parentKey, 'end')?.order ?? null,
      null,
    )

    // Update caches synchronously; the Y.js observer fires later, so reads
    // within this transaction would otherwise see stale data
    this.#parentCache.set(nodeKey, parentKey)
    addToSetMap(this.#childrenIndex, parentKey, nodeKey)
    this.#sortedChildrenCache.delete(parentKey)

    const nodeYMap = new Y.Map<string>()
    nodeYMap.set('parentKey', parentKey)
    nodeYMap.set('orderIndex', orderIndex)
    this.#structure.set(nodeKey, nodeYMap)
    this.#values.set(nodeKey, value)
  }

  updateNodeValue(key: string, value: T | null) {
    this.#assertLive()
    if (!this.#hasEntry(key)) {
      throw new Error(`Node ${key} does not exist`)
    }
    this.#values.set(key, value)
  }

  deleteNode(key: string) {
    this.#assertLive()
    if (key === this.#rootId) {
      throw new Error('Cannot delete root node')
    }

    // Capture parent before deletion for observer notification
    const nodeMap = this.#entry(key)
    const parentKey = nodeMap?.get('parentKey')

    this.#structure.delete(key)
    this.#values.delete(key)

    // Manual notify: the Y.js delete event may not preserve the old parentKey
    if (parentKey) {
      notifyAll(this.#childrenObservers.get(parentKey))
    }
  }

  deleteNodeAndDescendants(key: string) {
    this.#assertLive()
    if (key === this.#rootId) {
      throw new Error('Cannot delete root node')
    }

    // Capture parent before deletion for observer notification
    const nodeMap = this.#entry(key)
    const parentKey = nodeMap?.get('parentKey')

    const affectedParents = new Set<string>()
    if (parentKey) {
      affectedParents.add(parentKey)
    }

    const descendants = this.getAllDescendants(key)
    for (const nodeKey of [key, ...descendants]) {
      if (this.getNodeChildrenFromKey(nodeKey).length > 0) {
        affectedParents.add(nodeKey)
      }
    }

    // Notify before deleting so observers can still read the old data
    for (const parent of affectedParents) {
      notifyAll(this.#childrenObservers.get(parent))
    }

    this.#deleteKeys([...descendants, key])
  }

  moveChildToParent(childKey: string, newParentKey: string) {
    this.#assertLive()
    if (childKey === this.#rootId) {
      throw new Error('Cannot move root node')
    }

    const childYMap = this.#entry(childKey)
    if (!childYMap) {
      throw new Error(`Node ${childKey} does not exist`)
    }
    if (newParentKey !== this.#rootId && !this.#hasEntry(newParentKey)) {
      throw new Error(`Parent ${newParentKey} does not exist`)
    }

    for (const ancestor of this.#lineage(newParentKey)) {
      if (ancestor === childKey) {
        throw new Error('Cannot move node into its own descendant')
      }
    }

    const oldParent = this.#parentCache.get(childKey)
    if (oldParent) {
      removeFromSetMap(this.#childrenIndex, oldParent, childKey)
      this.#sortedChildrenCache.delete(oldParent)
    }
    this.#parentCache.set(childKey, newParentKey)
    addToSetMap(this.#childrenIndex, newParentKey, childKey)
    this.#sortedChildrenCache.delete(newParentKey)

    childYMap.set('parentKey', newParentKey)
  }

  #boundarySibling(parentKey: string, edge: Edge, fallback?: string) {
    let boundaryKey: string | null = null
    let boundaryOrder = ''
    for (const key of this.#childrenIndex.get(parentKey) ?? []) {
      const order = this.#entry(key)?.get('orderIndex') ?? fallback
      if (order === undefined) continue
      if (boundaryKey === null || isBeyond(edge, order, boundaryOrder)) {
        boundaryKey = key
        boundaryOrder = order
      }
    }
    return boundaryKey === null
      ? null
      : { key: boundaryKey, order: boundaryOrder }
  }

  #moveToBoundary(key: string, edge: Edge) {
    this.#assertLive()
    const nodeMap = this.#entry(key)
    if (!nodeMap) return

    const parentKey = nodeMap.get('parentKey')
    if (!parentKey) return

    const boundary = this.#boundarySibling(parentKey, edge, 'a0')
    if (!boundary || boundary.key === key) return

    const newOrderIndex =
      edge === 'start'
        ? generateKeyBetween(null, boundary.order)
        : generateKeyBetween(boundary.order, null)
    this.#sortedChildrenCache.delete(parentKey)
    nodeMap.set('orderIndex', newOrderIndex)
  }

  setNodeOrderToStart(key: string) {
    this.#moveToBoundary(key, 'start')
  }

  setNodeOrderToEnd(key: string) {
    this.#moveToBoundary(key, 'end')
  }

  /** The order key between `pivotOrder` and its nearest sibling toward `edge`, ignoring `key`. */
  #orderNextTo(parentKey: string, key: string, pivotOrder: string, edge: Edge) {
    let nearest: string | null = null
    for (const siblingKey of this.#childrenIndex.get(parentKey) ?? []) {
      const order = this.#entry(siblingKey)?.get('orderIndex') ?? 'a0'
      if (siblingKey === key || !isBeyond(edge, order, pivotOrder)) continue
      if (nearest === null || isBeyond(edge, nearest, order)) nearest = order
    }
    return edge === 'end'
      ? generateKeyBetween(pivotOrder, nearest)
      : generateKeyBetween(nearest, pivotOrder)
  }

  #moveAdjacent(key: string, pivotKey: string, side: 'after' | 'before') {
    this.#assertLive()
    const nodeMap = this.#entry(key)
    const pivotMap = this.#entry(pivotKey)
    if (!nodeMap || !pivotMap) return

    const nodeParent = nodeMap.get('parentKey')
    if (nodeParent !== pivotMap.get('parentKey')) {
      throw new Error('Nodes must have the same parent')
    }
    if (!nodeParent) return

    const newOrderIndex = this.#orderNextTo(
      nodeParent,
      key,
      pivotMap.get('orderIndex') ?? 'a0',
      side === 'after' ? 'end' : 'start',
    )
    this.#sortedChildrenCache.delete(nodeParent)
    nodeMap.set('orderIndex', newOrderIndex)
  }

  setNodeAfter(key: string, afterKey: string) {
    this.#moveAdjacent(key, afterKey, 'after')
  }

  setNodeBefore(key: string, beforeKey: string) {
    this.#moveAdjacent(key, beforeKey, 'before')
  }

  /** Subscribe to changes in a specific parent's children list */
  observeChildren(parentKey: string, callback: TreeObserver) {
    addToSetMap(this.#childrenObservers, parentKey, callback)
  }

  /** Unsubscribe from changes in a specific parent's children list */
  unobserveChildren(parentKey: string, callback: TreeObserver) {
    removeFromSetMap(this.#childrenObservers, parentKey, callback)
  }

  observe(callback: TreeObserver) {
    this.#structureObservers.add(callback)
  }

  unobserve(callback: TreeObserver) {
    this.#structureObservers.delete(callback)
  }

  /** Subscribe to changes for a specific node's value */
  observeNode(nodeKey: string, callback: TreeObserver) {
    addToSetMap(this.#nodeObservers, nodeKey, callback)
  }

  /** Unsubscribe from changes for a specific node's value */
  unobserveNode(nodeKey: string, callback: TreeObserver) {
    removeFromSetMap(this.#nodeObservers, nodeKey, callback)
  }

  /** Stops listening to the Y.Doc and drops every observer and cache; later writes throw. The maps themselves stay untouched. */
  destroy() {
    if (this.#destroyed) return
    this.#destroyed = true
    this.#structure.unobserveDeep(this.#onStructureChange)
    this.#values.unobserveDeep(this.#onValuesChange)
    this.#structureObservers.clear()
    this.#childrenObservers.clear()
    this.#nodeObservers.clear()
    this.#sortedChildrenCache.clear()
    this.#parentCache.clear()
    this.#childrenIndex.clear()
  }

  [Symbol.dispose]() {
    this.destroy()
  }
}
