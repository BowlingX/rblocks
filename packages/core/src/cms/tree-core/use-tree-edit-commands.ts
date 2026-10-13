import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { errorMessages } from '#errors/error-messages.js'

import type { TreeCommandContext } from './tree-command-context.js'
import type { AddNodeOpts, TreeOperations, TreeRowLike } from './types.js'

import { collectBranchIds } from './compute-drop-target.js'
import { isFolderNameConflict } from './folder-errors.js'
import { optimisticAddFields } from './optimistic-fields.js'
import { updateSubtreeRows } from './subtree-cache.js'

function useAddNode<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(context: TreeCommandContext<TOps, TRow, TNode>) {
  const { descriptor, queryVars, nodesRef, pending, notifyError } = context
  const [addMutation] = useMutation(descriptor.operations.add)
  return useCallback(
    (parentId: string | null, slug: string, opts?: AddNodeOpts) => {
      const tempId = crypto.randomUUID()
      const fields = optimisticAddFields(
        nodesRef.current,
        parentId,
        slug,
        opts,
        descriptor.computeOptimisticSlugPath,
      )
      pending.add(tempId)

      return addMutation({
        variables: descriptor.buildAddVariables(fields),
        optimisticResponse: descriptor.buildAddOptimistic({
          rowId: tempId,
          ...fields,
        }),
        update(cache, { data }) {
          const newRow = descriptor.readAddedRow(data)
          if (!newRow) return
          updateSubtreeRows(cache, descriptor, queryVars, (rows) => [
            ...rows,
            newRow,
          ])
        },
        onCompleted() {
          pending.remove(tempId)
        },
        onError() {
          pending.remove(tempId)
          notifyError(descriptor.messages.addFailed)
        },
      })
    },
    [addMutation, descriptor, queryVars, nodesRef, pending, notifyError],
  )
}

/** Add, rename and delete commands for a tree, with optimistic cache writes. */
export function useTreeEditCommands<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(context: TreeCommandContext<TOps, TRow, TNode>) {
  const { descriptor, queryVars, nodesRef, pending, notifyError } = context
  const addNode = useAddNode(context)
  const [deleteMutation] = useMutation(descriptor.operations.remove)
  const [renameMutation] = useMutation(descriptor.operations.rename)

  const deleteNode = useCallback(
    async (nodeId: string) => {
      if (pending.ids.has(nodeId)) return
      await deleteMutation({
        variables: descriptor.buildDeleteVariables(nodeId),
        optimisticResponse: descriptor.buildDeleteOptimistic(nodeId),
        update(cache) {
          const removedIds = collectBranchIds(nodesRef.current, nodeId)
          updateSubtreeRows(cache, descriptor, queryVars, (rows) =>
            rows.filter((n) => !removedIds.has(n.rowId)),
          )
        },
        onError() {
          notifyError(descriptor.messages.deleteFailed)
        },
      })
    },
    [deleteMutation, descriptor, queryVars, nodesRef, pending, notifyError],
  )

  const setNodeName = useCallback(
    (nodeId: string, name: string) => {
      const current = nodesRef.current.find((n) => n.rowId === nodeId)
      return renameMutation({
        variables: descriptor.buildRenameVariables(nodeId, name),
        optimisticResponse: current
          ? descriptor.buildRenameOptimistic(current, name)
          : undefined,
        onError(error) {
          notifyError(
            isFolderNameConflict(error)
              ? errorMessages.FOLDER_NAME_CONFLICT
              : descriptor.messages.renameFailed,
          )
        },
      })
    },
    [renameMutation, descriptor, nodesRef, notifyError],
  )

  return { addNode, deleteNode, setNodeName }
}
