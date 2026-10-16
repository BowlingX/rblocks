import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { TreeDropEvent } from '#ui/tree/tree-context.jsx'
import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { nextOrderIndex } from '#cms/tree-order'

import type { TreeCommandContext } from './tree-command-context.js'
import type { TreeOperations, TreeRowLike } from './types.js'

import {
  computeDropTarget,
  findNode,
  getSiblings,
} from './compute-drop-target.js'
import { optimisticMoveFields } from './optimistic-fields.js'
import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'

function useMoveNode<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(context: TreeCommandContext<TOps, TRow, TNode>) {
  const { descriptor, nodesRef, pending, notifyError } = context
  const [moveMutation] = useMutation(descriptor.operations.move)
  return useCallback(
    (nodeId: string, newParentId: string | null, newOrderIndex?: string) => {
      if (pending.ids.has(nodeId)) return

      const nodes = nodesRef.current
      const currentNode = findNode(nodes, nodeId)
      const orderIndex =
        newOrderIndex ?? nextOrderIndex(getSiblings(nodes, newParentId))
      const settle = pending.track(nodeId, () =>
        notifyError(descriptor.messages.moveFailed),
      )

      moveMutation({
        variables: descriptor.buildMoveVariables(
          nodeId,
          newParentId,
          orderIndex,
        ),
        optimisticResponse:
          currentNode &&
          descriptor.buildMoveOptimistic(
            optimisticMoveFields(
              nodes,
              currentNode,
              newParentId,
              orderIndex,
              descriptor.computeOptimisticSlugPath,
            ),
          ),
        ...settle,
      })
    },
    [moveMutation, descriptor, nodesRef, pending, notifyError],
  )
}

/** Move, reorder and drag-and-drop commands for a tree. */
export function useTreeMoveCommands<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(context: TreeCommandContext<TOps, TRow, TNode>) {
  const { descriptor, nodesRef, pending, notifyError } = context
  const moveNode = useMoveNode(context)
  const [reorderMutation] = useMutation(descriptor.operations.reorder)

  const reorderNode = useCallback(
    (nodeId: string, newOrderIndex: string) => {
      if (pending.ids.has(nodeId)) return
      const settle = pending.track(nodeId, () =>
        notifyError(descriptor.messages.reorderFailed),
      )
      reorderMutation({
        variables: descriptor.buildReorderVariables(nodeId, newOrderIndex),
        refetchQueries: [
          {
            query: descriptor.operations.fetchSubtree,
            variables: ROOT_SUBTREE_VARS,
          },
        ],
        ...settle,
      })
    },
    [reorderMutation, descriptor, pending, notifyError],
  )

  const handleDrop = useCallback(
    (event: TreeDropEvent) => {
      if (event.kind !== 'move') return
      if (pending.ids.has(event.draggedId)) return
      const { parentId, orderIndex } = computeDropTarget(
        nodesRef.current,
        event,
      )
      moveNode(event.draggedId, parentId, orderIndex)
    },
    [moveNode, nodesRef, pending],
  )

  return { moveNode, reorderNode, handleDrop }
}
