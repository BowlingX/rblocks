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

/** Move, reorder and drag-and-drop commands for a tree. */
export function useTreeMoveCommands<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>({
  descriptor,
  queryVars,
  nodesRef,
  pending,
  notifyError,
}: TreeCommandContext<TOps, TRow, TNode>) {
  const [moveMutation] = useMutation(descriptor.operations.move)
  const [reorderMutation] = useMutation(descriptor.operations.reorder)

  const moveNode = useCallback(
    (nodeId: string, newParentId: string | null, newOrderIndex?: string) => {
      if (pending.ids.has(nodeId)) return

      const nodes = nodesRef.current
      const currentNode = findNode(nodes, nodeId)
      const isCrossParent = (currentNode?.parentId ?? null) !== newParentId
      const orderIndex =
        newOrderIndex ?? nextOrderIndex(getSiblings(nodes, newParentId))
      const settle = () => {
        if (isCrossParent) pending.remove(nodeId)
      }
      if (isCrossParent) pending.add(nodeId)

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
        onCompleted: settle,
        onError() {
          settle()
          notifyError(descriptor.messages.moveFailed)
        },
      })
    },
    [moveMutation, descriptor, nodesRef, pending, notifyError],
  )

  const reorderNode = useCallback(
    (nodeId: string, newOrderIndex: string) => {
      if (pending.ids.has(nodeId)) return
      reorderMutation({
        variables: descriptor.buildReorderVariables(nodeId, newOrderIndex),
        refetchQueries: [
          { query: descriptor.operations.fetchSubtree, variables: queryVars },
        ],
        onError() {
          notifyError(descriptor.messages.reorderFailed)
        },
      })
    },
    [reorderMutation, descriptor, queryVars, pending, notifyError],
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
