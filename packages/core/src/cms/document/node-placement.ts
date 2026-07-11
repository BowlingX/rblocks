import type * as Y from 'yjs'

import type { NodeTree } from './node-map.js'

export function createNodePlacement(ydoc: Y.Doc, tree: NodeTree) {
  function captureNodePosition(nodeId: string) {
    const parentId = tree.getNodeParentFromKey(nodeId)
    if (!parentId) return null
    const siblings = tree.getNodeChildrenFromKey(parentId)
    const index = siblings.indexOf(nodeId)
    const prevSibling = index > 0 ? siblings[index - 1] : null
    return { parentId, index, prevSibling }
  }

  function restoreNodePosition(
    nodeId: string,
    position: NonNullable<ReturnType<typeof captureNodePosition>>,
  ) {
    if (position.index === 0) {
      tree.setNodeOrderToStart(nodeId)
    } else if (position.prevSibling) {
      tree.setNodeAfter(nodeId, position.prevSibling)
    }
  }

  function moveNode(nodeId: string, targetParentId: string, index?: number) {
    ydoc.transact(() => {
      const currentParent = tree.getNodeParentFromKey(nodeId)

      if (currentParent !== targetParentId) {
        tree.moveChildToParent(nodeId, targetParentId)
      }

      if (index !== undefined) {
        const siblings = tree.getNodeChildrenFromKey(targetParentId)
        const otherSiblings = siblings.filter((id) => id !== nodeId)

        if (index === 0 || otherSiblings.length === 0) {
          tree.setNodeOrderToStart(nodeId)
        } else if (index >= otherSiblings.length) {
          tree.setNodeOrderToEnd(nodeId)
        } else {
          const afterNode = otherSiblings[index - 1]
          if (afterNode) tree.setNodeAfter(nodeId, afterNode)
        }
        return
      }
      tree.setNodeOrderToEnd(nodeId)
    })
  }

  return { captureNodePosition, restoreNodePosition, moveNode }
}

export type NodePlacement = ReturnType<typeof createNodePlacement>
