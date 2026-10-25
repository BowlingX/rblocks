import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'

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
  const client = useApolloClient()
  return useCallback(
    (nodeId: string, newParentId: string | null, newOrderIndex?: string) => {
      const settle = pending.track(nodeId, () =>
        notifyError(descriptor.messages.moveFailed),
      )
      if (!settle) return

      const nodes = nodesRef.current
      const currentNode = findNode(nodes, nodeId)
      const orderIndex =
        newOrderIndex ?? nextOrderIndex(getSiblings(nodes, newParentId))

      void settle(
        client.mutate({
          mutation: descriptor.operations.move,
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
        }),
      )
    },
    [client, descriptor, nodesRef, pending, notifyError],
  )
}

/** Move, reorder and drag-and-drop commands for a tree. */
export function useTreeMoveCommands<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(context: TreeCommandContext<TOps, TRow, TNode>) {
  const { descriptor, nodesRef, pending, notifyError } = context
  const client = useApolloClient()
  const moveNode = useMoveNode(context)

  const reorderNode = useCallback(
    (nodeId: string, newOrderIndex: string) => {
      const settle = pending.track(nodeId, () =>
        notifyError(descriptor.messages.reorderFailed),
      )
      if (!settle) return
      void settle(
        client.mutate({
          mutation: descriptor.operations.reorder,
          variables: descriptor.buildReorderVariables(nodeId, newOrderIndex),
          refetchQueries: [
            {
              query: descriptor.operations.fetchSubtree,
              variables: ROOT_SUBTREE_VARS,
            },
          ],
        }),
      )
    },
    [client, descriptor, pending, notifyError],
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
