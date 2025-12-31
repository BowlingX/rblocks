// TreeStore.ts

import { produce, enableMapSet, Draft, castDraft, current } from 'immer'

enableMapSet()

export interface TreeNodeData {
  id: string
  label: string
  parentId: string | null
  order: number
  data?: Record<string, unknown>
}

export interface TreeState {
  nodes: TreeNodeData[]
  expandedIds: string[]
  version?: number
}

export interface ComputedTreeNode extends TreeNodeData {
  depth: number
  hasChildren: boolean
}

interface InternalState {
  nodeMap: Map<string, TreeNodeData>
  childrenMap: Map<string, Set<string>>
  expandedIds: Set<string>
  visibleNodes: ComputedTreeNode[]
  // Index to quickly find a node's position in visibleNodes
  visibleNodeIndex: Map<string, number>
  version: number
}

export class TreeStore {
  private state: InternalState

  constructor(initialState?: TreeState) {
    this.state = {
      nodeMap: new Map(),
      childrenMap: new Map(),
      expandedIds: new Set(),
      visibleNodes: [],
      visibleNodeIndex: new Map(),
      version: 0,
    }

    if (initialState) {
      this.deserialize(initialState)
    }
  }

  getVersion(): number {
    return this.state.version
  }

  serialize(): TreeState {
    return {
      nodes: Array.from(this.state.nodeMap.values()),
      expandedIds: Array.from(this.state.expandedIds),
      version: this.state.version,
    }
  }

  deserialize(treeState: TreeState): void {
    this.state.nodeMap.clear()
    this.state.childrenMap.clear()
    this.state.expandedIds = new Set(treeState.expandedIds)
    this.state.version = treeState.version ?? 0

    treeState.nodes.forEach((node) => {
      this.state.nodeMap.set(node.id, node)
    })

    treeState.nodes.forEach((node) => {
      if (node.parentId) {
        if (!this.state.childrenMap.has(node.parentId)) {
          this.state.childrenMap.set(node.parentId, new Set())
        }
        this.state.childrenMap.get(node.parentId)!.add(node.id)
      }
    })

    // Full recompute on deserialize
    this.rebuildVisibleNodes()
  }

  // Full recompute - only used on initialization
  private rebuildVisibleNodes(): void {
    this.state.visibleNodes = []
    this.state.visibleNodeIndex.clear()

    const hasChildren = (id: string): boolean => {
      const children = this.state.childrenMap.get(id)
      return children ? children.size > 0 : false
    }

    const getChildren = (parentId: string | null): TreeNodeData[] => {
      const childIds = parentId
        ? this.state.childrenMap.get(parentId)
        : Array.from(this.state.nodeMap.values())
            .filter((n) => n.parentId === null)
            .map((n) => n.id)

      if (!childIds) return []

      return Array.from(childIds)
        .map((id) => this.state.nodeMap.get(id)!)
        .filter(Boolean)
        .sort((a, b) => a.order - b.order)
    }

    const traverse = (nodeId: string, depth: number) => {
      const node = this.state.nodeMap.get(nodeId)
      if (!node) return

      const computed: ComputedTreeNode = {
        ...node,
        depth,
        hasChildren: hasChildren(nodeId),
      }

      const index = this.state.visibleNodes.length
      this.state.visibleNodes.push(computed)
      this.state.visibleNodeIndex.set(nodeId, index)

      if (this.state.expandedIds.has(nodeId)) {
        const children = getChildren(nodeId)
        children.forEach((child) => traverse(child.id, depth + 1))
      }
    }

    const roots = getChildren(null)
    roots.forEach((root) => traverse(root.id, 0))
  }

  // Helper to update state with incremental visible nodes updates
  private updateState(updater: (draft: Draft<InternalState>) => void): void {
    this.state = produce(this.state, updater)
  }

  // Incremental update helpers

  /**
   * Remove a node and all its descendants from visible nodes
   */
  private removeFromVisible(draft: Draft<InternalState>, nodeId: string): void {
    const index = draft.visibleNodeIndex.get(nodeId)
    if (index === undefined) return

    // Find how many nodes to remove (this node + visible descendants)
    let count = 1
    const node = draft.visibleNodes[index]

    // Count consecutive descendants (they're always after the parent)
    for (let i = index + 1; i < draft.visibleNodes.length; i++) {
      const nextNode = draft.visibleNodes[i]
      if (nextNode.depth <= node.depth) break
      count++
    }

    // Remove the nodes
    const removed = draft.visibleNodes.splice(index, count)

    // Update index map for removed nodes
    removed.forEach((n) => draft.visibleNodeIndex.delete(n.id))

    // Update index map for nodes after removal
    for (let i = index; i < draft.visibleNodes.length; i++) {
      draft.visibleNodeIndex.set(draft.visibleNodes[i].id, i)
    }
  }

  /**
   * Insert nodes at a specific position in visible nodes
   */
  private insertIntoVisible(
    draft: Draft<InternalState>,
    afterNodeId: string | null,
    nodesToInsert: ComputedTreeNode[],
  ): void {
    if (nodesToInsert.length === 0) return

    let insertIndex = 0

    if (afterNodeId === null) {
      // Insert at the beginning
      insertIndex = 0
    } else {
      const afterIndex = draft.visibleNodeIndex.get(afterNodeId)
      if (afterIndex === undefined) return

      // Find the position after this node and all its visible descendants
      const afterNode = draft.visibleNodes[afterIndex]
      insertIndex = afterIndex + 1

      // Skip over visible descendants
      while (insertIndex < draft.visibleNodes.length) {
        const nextNode = draft.visibleNodes[insertIndex]
        if (nextNode.depth <= afterNode.depth) break
        insertIndex++
      }
    }

    // Insert the nodes
    draft.visibleNodes.splice(insertIndex, 0, ...castDraft(nodesToInsert))

    // Update index map for all nodes from insertion point onwards
    for (let i = insertIndex; i < draft.visibleNodes.length; i++) {
      draft.visibleNodeIndex.set(draft.visibleNodes[i].id, i)
    }
  }

  /**
   * Update a single node in place (properties changed but position didn't)
   */
  private updateNodeInPlace(
    draft: Draft<InternalState>,
    nodeId: string,
    updates: Partial<TreeNodeData>,
  ): void {
    const index = draft.visibleNodeIndex.get(nodeId)
    if (index === undefined) return

    const currentNode = draft.visibleNodes[index]
    const childrenMap = current(draft.childrenMap)
    const children = childrenMap.get(nodeId)

    draft.visibleNodes[index] = {
      ...current(currentNode),
      ...updates,
      hasChildren: children ? children.size > 0 : false,
    }
  }

  /**
   * Collect all nodes that should be visible under a parent
   */
  private collectVisibleDescendants(
    nodeMap: Map<string, TreeNodeData>,
    childrenMap: Map<string, Set<string>>,
    expandedIds: Set<string>,
    nodeId: string,
    depth: number,
  ): ComputedTreeNode[] {
    const result: ComputedTreeNode[] = []
    const node = nodeMap.get(nodeId)
    if (!node) return result

    const children = childrenMap.get(nodeId)
    const hasChildren = children ? children.size > 0 : false

    result.push({ ...node, depth, hasChildren })

    if (expandedIds.has(nodeId) && children) {
      const sortedChildren = Array.from(children)
        .map((id) => nodeMap.get(id)!)
        .filter(Boolean)
        .sort((a, b) => a.order - b.order)

      sortedChildren.forEach((child) => {
        result.push(
          ...this.collectVisibleDescendants(
            nodeMap,
            childrenMap,
            expandedIds,
            child.id,
            depth + 1,
          ),
        )
      })
    }

    return result
  }

  // Get methods (no changes)
  getNode(id: string): TreeNodeData | undefined {
    return this.state.nodeMap.get(id)
  }

  getAllNodes(): TreeNodeData[] {
    return Array.from(this.state.nodeMap.values())
  }

  getChildren(parentId: string | null): TreeNodeData[] {
    const childIds = parentId
      ? this.state.childrenMap.get(parentId)
      : this.getRootIds()

    if (!childIds) return []

    return Array.from(childIds)
      .map((id) => this.state.nodeMap.get(id)!)
      .filter(Boolean)
      .sort((a, b) => a.order - b.order)
  }

  getRoots(): TreeNodeData[] {
    return this.getChildren(null)
  }

  private getRootIds(): Set<string> {
    const roots = new Set<string>()
    this.state.nodeMap.forEach((node) => {
      if (node.parentId === null) {
        roots.add(node.id)
      }
    })
    return roots
  }

  hasChildren(id: string): boolean {
    const children = this.state.childrenMap.get(id)
    return children ? children.size > 0 : false
  }

  getPath(id: string): string[] {
    const path: string[] = []
    let currentId: string | null = id

    while (currentId) {
      path.unshift(currentId)
      const node = this.state.nodeMap.get(currentId)
      currentId = node?.parentId ?? null
    }

    return path
  }

  isDescendant(nodeId: string, ancestorId: string): boolean {
    let currentId: string | null = nodeId

    while (currentId) {
      if (currentId === ancestorId) return true
      const node = this.state.nodeMap.get(currentId)
      currentId = node?.parentId ?? null
    }

    return false
  }

  isExpanded(id: string): boolean {
    return this.state.expandedIds.has(id)
  }

  // Expand/collapse with incremental updates

  toggleExpand(id: string): void {
    const wasExpanded = this.state.expandedIds.has(id)

    this.updateState((draft) => {
      if (wasExpanded) {
        // Collapse: remove descendants from visible
        draft.expandedIds.delete(id)

        // Find all visible children and remove them
        const index = draft.visibleNodeIndex.get(id)
        if (index !== undefined) {
          const node = draft.visibleNodes[index]
          let count = 0

          for (let i = index + 1; i < draft.visibleNodes.length; i++) {
            const nextNode = draft.visibleNodes[i]
            if (nextNode.depth <= node.depth) break
            count++
          }

          if (count > 0) {
            const removed = draft.visibleNodes.splice(index + 1, count)
            removed.forEach((n) => draft.visibleNodeIndex.delete(n.id))

            // Update indices
            for (let i = index + 1; i < draft.visibleNodes.length; i++) {
              draft.visibleNodeIndex.set(draft.visibleNodes[i].id, i)
            }
          }
        }
      } else {
        // Expand: add immediate children to visible
        draft.expandedIds.add(id)

        const index = draft.visibleNodeIndex.get(id)
        if (index !== undefined) {
          const parentNode = draft.visibleNodes[index]
          const children = current(draft.childrenMap).get(id)

          if (children) {
            const nodeMap = current(draft.nodeMap)
            const childrenMap = current(draft.childrenMap)
            const expandedIds = current(draft.expandedIds)

            const sortedChildren = Array.from(children)
              .map((childId) => nodeMap.get(childId)!)
              .filter(Boolean)
              .sort((a, b) => a.order - b.order)

            const nodesToInsert: ComputedTreeNode[] = []
            sortedChildren.forEach((child) => {
              nodesToInsert.push(
                ...this.collectVisibleDescendants(
                  nodeMap,
                  childrenMap,
                  expandedIds,
                  child.id,
                  parentNode.depth + 1,
                ),
              )
            })

            if (nodesToInsert.length > 0) {
              draft.visibleNodes.splice(
                index + 1,
                0,
                ...castDraft(nodesToInsert),
              )

              // Update indices
              for (let i = index + 1; i < draft.visibleNodes.length; i++) {
                draft.visibleNodeIndex.set(draft.visibleNodes[i].id, i)
              }
            }
          }
        }
      }

      draft.version++
    })
  }

  expand(id: string): void {
    if (this.state.expandedIds.has(id)) return
    this.toggleExpand(id)
  }

  collapse(id: string): void {
    if (!this.state.expandedIds.has(id)) return
    this.toggleExpand(id)
  }

  expandAll(): void {
    this.updateState((draft) => {
      draft.nodeMap.forEach((_, id) => {
        const children = draft.childrenMap.get(id)
        if (children && children.size > 0) {
          draft.expandedIds.add(id)
        }
      })
      draft.version++
    })

    // Full rebuild is simpler for expandAll
    this.rebuildVisibleNodes()
  }

  collapseAll(): void {
    this.updateState((draft) => {
      draft.expandedIds.clear()
      draft.visibleNodes = castDraft(
        this.getRoots().map((root) => ({
          ...root,
          depth: 0,
          hasChildren: (draft.childrenMap.get(root.id)?.size ?? 0) > 0,
        })),
      )
      draft.visibleNodeIndex.clear()
      draft.visibleNodes.forEach((node, idx) => {
        draft.visibleNodeIndex.set(node.id, idx)
      })
      draft.version++
    })
  }

  expandAncestors(id: string): void {
    const node = this.state.nodeMap.get(id)
    if (!node) return

    const ancestorsToExpand: string[] = []
    let currentId = node.parentId
    while (currentId) {
      if (!this.state.expandedIds.has(currentId)) {
        ancestorsToExpand.push(currentId)
      }
      const currentNode = this.state.nodeMap.get(currentId)
      currentId = currentNode?.parentId ?? null
    }

    // Expand from root to leaf for proper incremental updates
    ancestorsToExpand.reverse().forEach((ancestorId) => {
      this.expand(ancestorId)
    })
  }

  // Add node with incremental update
  addNode(
    label: string,
    parentId: string | null = null,
    data?: Record<string, unknown>,
  ): string {
    const siblings = this.getChildren(parentId)
    const maxOrder =
      siblings.length > 0 ? Math.max(...siblings.map((n) => n.order)) : -1

    const id = `node-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`

    const newNode: TreeNodeData = {
      id,
      label,
      parentId,
      order: maxOrder + 1,
      data,
    }

    this.updateState((draft) => {
      draft.nodeMap.set(id, castDraft(newNode))

      if (parentId) {
        if (!draft.childrenMap.has(parentId)) {
          draft.childrenMap.set(parentId, new Set())
        }
        draft.childrenMap.get(parentId)!.add(id)

        // Update parent's hasChildren if it's visible
        const parentIndex = draft.visibleNodeIndex.get(parentId)
        if (parentIndex !== undefined) {
          const parentNode = draft.visibleNodes[parentIndex]
          draft.visibleNodes[parentIndex] = {
            ...current(parentNode),
            hasChildren: true,
          }
        }

        // If parent is expanded and visible, add the new node
        if (draft.expandedIds.has(parentId)) {
          const parentIndex = draft.visibleNodeIndex.get(parentId)
          if (parentIndex !== undefined) {
            const parentNode = draft.visibleNodes[parentIndex]
            const computed: ComputedTreeNode = {
              ...newNode,
              depth: parentNode.depth + 1,
              hasChildren: false,
            }

            // Find insertion point (after parent and all existing children)
            let insertIndex = parentIndex + 1
            while (insertIndex < draft.visibleNodes.length) {
              const nextNode = draft.visibleNodes[insertIndex]
              if (nextNode.depth <= parentNode.depth) break
              if (
                nextNode.parentId === parentId &&
                nextNode.order >= newNode.order
              )
                break
              insertIndex++
            }

            draft.visibleNodes.splice(insertIndex, 0, castDraft(computed))

            // Update indices
            for (let i = insertIndex; i < draft.visibleNodes.length; i++) {
              draft.visibleNodeIndex.set(draft.visibleNodes[i].id, i)
            }
          }
        }
      } else {
        // Root node - always visible
        const computed: ComputedTreeNode = {
          ...newNode,
          depth: 0,
          hasChildren: false,
        }

        // Find correct position among roots
        const roots = Array.from(draft.nodeMap.values())
          .filter((n) => n.parentId === null && n.id !== id)
          .sort((a, b) => a.order - b.order)

        let insertIndex = 0
        for (const root of roots) {
          if (root.order >= newNode.order) break
          const rootIndex = draft.visibleNodeIndex.get(root.id)
          if (rootIndex !== undefined) {
            const rootNode = draft.visibleNodes[rootIndex]
            insertIndex = rootIndex + 1

            // Skip over descendants
            while (insertIndex < draft.visibleNodes.length) {
              const nextNode = draft.visibleNodes[insertIndex]
              if (nextNode.depth === 0) break
              insertIndex++
            }
          }
        }

        draft.visibleNodes.splice(insertIndex, 0, castDraft(computed))

        // Update indices
        for (let i = insertIndex; i < draft.visibleNodes.length; i++) {
          draft.visibleNodeIndex.set(draft.visibleNodes[i].id, i)
        }
      }

      draft.version++
    })

    return id
  }

  // Update node with incremental update
  updateNode(id: string, updates: Partial<Omit<TreeNodeData, 'id'>>): boolean {
    const node = this.state.nodeMap.get(id)
    if (!node) return false

    const { parentId, order, ...safeUpdates } = updates

    this.updateState((draft) => {
      const currentNode = current(draft.nodeMap.get(id)!)
      draft.nodeMap.set(id, { ...currentNode, ...safeUpdates })

      // Update in visible nodes if present
      this.updateNodeInPlace(draft, id, safeUpdates)

      draft.version++
    })

    return true
  }

  // Delete node with incremental update
  deleteNode(id: string, deleteDescendants = true): boolean {
    const node = this.state.nodeMap.get(id)
    if (!node) return false

    this.updateState((draft) => {
      if (deleteDescendants) {
        // Remove from visible first
        this.removeFromVisible(draft, id)

        // Delete all descendants
        const toDelete = this.getAllDescendants(id)
        toDelete.add(id)

        const nodeMap = current(draft.nodeMap)
        toDelete.forEach((nodeId) => {
          const n = nodeMap.get(nodeId)
          if (n?.parentId) {
            draft.childrenMap.get(n.parentId)?.delete(nodeId)
          }
          draft.nodeMap.delete(nodeId)
          draft.expandedIds.delete(nodeId)
          draft.childrenMap.delete(nodeId)
        })

        // Update parent's hasChildren if needed
        if (node.parentId) {
          const siblings = draft.childrenMap.get(node.parentId)
          if (!siblings || siblings.size === 0) {
            const parentIndex = draft.visibleNodeIndex.get(node.parentId)
            if (parentIndex !== undefined) {
              const parentNode = draft.visibleNodes[parentIndex]
              draft.visibleNodes[parentIndex] = {
                ...current(parentNode),
                hasChildren: false,
              }
            }
          }
        }
      } else {
        // Move children up one level - requires full rebuild for simplicity
        const children = this.state.childrenMap.get(id)
        if (children) {
          const nodeMap = current(draft.nodeMap)
          children.forEach((childId) => {
            const child = nodeMap.get(childId)
            if (child) {
              draft.nodeMap.set(childId, { ...child, parentId: node.parentId })

              if (node.parentId) {
                if (!draft.childrenMap.has(node.parentId)) {
                  draft.childrenMap.set(node.parentId, new Set())
                }
                draft.childrenMap.get(node.parentId)!.add(childId)
              }
            }
          })
        }

        if (node.parentId) {
          draft.childrenMap.get(node.parentId)?.delete(id)
        }
        draft.nodeMap.delete(id)
        draft.expandedIds.delete(id)
        draft.childrenMap.delete(id)

        // Rebuild is simpler here
        draft.visibleNodes = []
        draft.visibleNodeIndex.clear()
      }

      draft.version++
    })

    // If we did a partial delete, rebuild
    if (!deleteDescendants) {
      this.rebuildVisibleNodes()
    }

    return true
  }

  private getAllDescendants(id: string): Set<string> {
    const descendants = new Set<string>()
    const children = this.state.childrenMap.get(id)

    if (children) {
      children.forEach((childId) => {
        descendants.add(childId)
        const childDescendants = this.getAllDescendants(childId)
        childDescendants.forEach((d) => descendants.add(d))
      })
    }

    return descendants
  }

  // Move/reorder with incremental updates
  moveNode(
    nodeId: string,
    newParentId: string | null,
    insertIndex?: number,
  ): boolean {
    const node = this.state.nodeMap.get(nodeId)
    if (!node) return false

    if (newParentId && this.isDescendant(newParentId, nodeId)) {
      return false
    }

    // For moves, it's often simpler to rebuild
    // But we can optimize for simple cases
    const isSameParent = node.parentId === newParentId

    if (!isSameParent) {
      // Different parent - remove and re-add
      const oldSiblings = this.getChildren(node.parentId).filter(
        (n) => n.id !== nodeId,
      )
      const newSiblings = this.getChildren(newParentId).filter(
        (n) => n.id !== nodeId,
      )
      const targetIndex = insertIndex ?? newSiblings.length

      this.updateState((draft) => {
        // Remove from visible
        const wasVisible = draft.visibleNodeIndex.has(nodeId)
        if (wasVisible) {
          this.removeFromVisible(draft, nodeId)
        }

        // Update structure
        if (node.parentId) {
          draft.childrenMap.get(node.parentId)?.delete(nodeId)
        }

        if (newParentId) {
          if (!draft.childrenMap.has(newParentId)) {
            draft.childrenMap.set(newParentId, new Set())
          }
          draft.childrenMap.get(newParentId)!.add(nodeId)
        }

        draft.nodeMap.set(nodeId, {
          ...node,
          parentId: newParentId,
          order: targetIndex,
        })

        // Reorder siblings
        newSiblings.forEach((sibling, idx) => {
          const newOrder = idx >= targetIndex ? idx + 1 : idx
          const currentSibling = current(draft.nodeMap.get(sibling.id)!)
          draft.nodeMap.set(sibling.id, { ...currentSibling, order: newOrder })
        })

        oldSiblings.forEach((sibling, idx) => {
          const currentSibling = current(draft.nodeMap.get(sibling.id)!)
          draft.nodeMap.set(sibling.id, { ...currentSibling, order: idx })
        })

        // Update old parent's hasChildren
        if (node.parentId) {
          const oldParentHasChildren =
            (draft.childrenMap.get(node.parentId)?.size ?? 0) > 0
          const oldParentIndex = draft.visibleNodeIndex.get(node.parentId)
          if (oldParentIndex !== undefined) {
            const oldParentNode = draft.visibleNodes[oldParentIndex]
            draft.visibleNodes[oldParentIndex] = {
              ...current(oldParentNode),
              hasChildren: oldParentHasChildren,
            }
          }
        }

        // Update new parent's hasChildren
        if (newParentId) {
          const newParentIndex = draft.visibleNodeIndex.get(newParentId)
          if (newParentIndex !== undefined) {
            const newParentNode = draft.visibleNodes[newParentIndex]
            draft.visibleNodes[newParentIndex] = {
              ...current(newParentNode),
              hasChildren: true,
            }
          }
        }

        draft.version++
      })

      // Re-insert if new parent is expanded
      if (newParentId === null || this.state.expandedIds.has(newParentId)) {
        this.updateState((draft) => {
          const nodeMap = current(draft.nodeMap)
          const childrenMap = current(draft.childrenMap)
          const expandedIds = current(draft.expandedIds)

          const movedNode = nodeMap.get(nodeId)!
          const parentNode = newParentId
            ? draft.visibleNodes[draft.visibleNodeIndex.get(newParentId)!]
            : null
          const depth = parentNode ? parentNode.depth + 1 : 0

          const nodesToInsert = this.collectVisibleDescendants(
            nodeMap,
            childrenMap,
            expandedIds,
            nodeId,
            depth,
          )

          if (nodesToInsert.length > 0) {
            // Find insertion point
            let insertIdx = 0
            if (newParentId) {
              const parentIndex = draft.visibleNodeIndex.get(newParentId)!
              insertIdx = parentIndex + 1

              // Find position based on order
              const siblings = Array.from(childrenMap.get(newParentId) || [])
                .map((id) => nodeMap.get(id)!)
                .filter((n) => n.id !== nodeId)
                .sort((a, b) => a.order - b.order)

              for (const sibling of siblings) {
                if (sibling.order >= movedNode.order) break
                const siblingIdx = draft.visibleNodeIndex.get(sibling.id)
                if (siblingIdx !== undefined && siblingIdx >= insertIdx) {
                  insertIdx = siblingIdx + 1
                  // Skip descendants
                  const siblingNode = draft.visibleNodes[siblingIdx]
                  while (insertIdx < draft.visibleNodes.length) {
                    const nextNode = draft.visibleNodes[insertIdx]
                    if (nextNode.depth <= siblingNode.depth) break
                    insertIdx++
                  }
                }
              }
            } else {
              // Root level
              const roots = Array.from(nodeMap.values())
                .filter((n) => n.parentId === null && n.id !== nodeId)
                .sort((a, b) => a.order - b.order)

              for (const root of roots) {
                if (root.order >= movedNode.order) break
                const rootIdx = draft.visibleNodeIndex.get(root.id)
                if (rootIdx !== undefined) {
                  insertIdx = rootIdx + 1
                  while (insertIdx < draft.visibleNodes.length) {
                    const nextNode = draft.visibleNodes[insertIdx]
                    if (nextNode.depth === 0) break
                    insertIdx++
                  }
                }
              }
            }

            draft.visibleNodes.splice(insertIdx, 0, ...castDraft(nodesToInsert))

            for (let i = insertIdx; i < draft.visibleNodes.length; i++) {
              draft.visibleNodeIndex.set(draft.visibleNodes[i].id, i)
            }
          }
        })
      }
    } else {
      // Same parent - just reorder (simpler, can do incremental)
      this.reorderNode(
        nodeId,
        insertIndex ?? this.getChildren(newParentId).length,
      )
    }

    return true
  }

  reorderNode(nodeId: string, newIndex: number): boolean {
    const node = this.state.nodeMap.get(nodeId)
    if (!node) return false

    const siblings = this.getChildren(node.parentId).filter(
      (n) => n.id !== nodeId,
    )
    const targetIndex = Math.max(0, Math.min(newIndex, siblings.length))

    if (node.order === targetIndex) return true

    this.updateState((draft) => {
      const currentNode = current(draft.nodeMap.get(nodeId)!)
      draft.nodeMap.set(nodeId, { ...currentNode, order: targetIndex })

      siblings.forEach((sibling, idx) => {
        const newOrder = idx >= targetIndex ? idx + 1 : idx
        const currentSibling = current(draft.nodeMap.get(sibling.id)!)
        draft.nodeMap.set(sibling.id, { ...currentSibling, order: newOrder })
      })

      // If node is visible, we need to move it in the visible array
      const nodeIndex = draft.visibleNodeIndex.get(nodeId)
      if (nodeIndex !== undefined) {
        const nodeInVisible = draft.visibleNodes[nodeIndex]

        // Count how many nodes to move (node + its visible descendants)
        let count = 1
        for (let i = nodeIndex + 1; i < draft.visibleNodes.length; i++) {
          const nextNode = draft.visibleNodes[i]
          if (nextNode.depth <= nodeInVisible.depth) break
          count++
        }

        // Extract the nodes
        const nodesToMove = draft.visibleNodes.splice(nodeIndex, count)

        // Find new position
        let newPosition = nodeIndex
        const parentId = node.parentId

        if (node.order < targetIndex) {
          // Moving down - find the sibling at targetIndex
          for (const sibling of siblings) {
            if (sibling.order === targetIndex) {
              const siblingIndex = draft.visibleNodeIndex.get(sibling.id)
              if (siblingIndex !== undefined && siblingIndex < nodeIndex) {
                newPosition = siblingIndex + 1
                const siblingNode = draft.visibleNodes[siblingIndex]
                while (newPosition < draft.visibleNodes.length) {
                  const nextNode = draft.visibleNodes[newPosition]
                  if (nextNode.depth <= siblingNode.depth) break
                  newPosition++
                }
              }
              break
            }
          }
        } else {
          // Moving up - find the sibling at targetIndex - 1
          const targetSibling = siblings.find(
            (s) => s.order === targetIndex - 1,
          )
          if (targetSibling) {
            const siblingIndex = draft.visibleNodeIndex.get(targetSibling.id)
            if (siblingIndex !== undefined) {
              newPosition = siblingIndex + 1
              const siblingNode = draft.visibleNodes[siblingIndex]
              while (newPosition < draft.visibleNodes.length) {
                const nextNode = draft.visibleNodes[newPosition]
                if (nextNode.depth <= siblingNode.depth) break
                newPosition++
              }
            }
          } else if (parentId) {
            // No previous sibling, go right after parent
            const parentIndex = draft.visibleNodeIndex.get(parentId)
            if (parentIndex !== undefined) {
              newPosition = parentIndex + 1
            }
          } else {
            // Root level, no previous sibling
            newPosition = 0
          }
        }

        // Adjust for removal
        if (newPosition > nodeIndex) {
          newPosition -= count
        }

        // Re-insert
        draft.visibleNodes.splice(newPosition, 0, ...nodesToMove)

        // Update all indices
        draft.visibleNodeIndex.clear()
        draft.visibleNodes.forEach((n, idx) => {
          draft.visibleNodeIndex.set(n.id, idx)
        })
      }

      draft.version++
    })

    return true
  }

  getVisibleNodes(): ComputedTreeNode[] {
    return this.state.visibleNodes
  }

  clone(): TreeStore {
    return new TreeStore(this.serialize())
  }
}
