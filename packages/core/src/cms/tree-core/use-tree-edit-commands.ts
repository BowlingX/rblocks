import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { errorMessages } from '#errors/error-messages.js'

import type { TreeCommandContext } from './tree-command-context.js'
import type { AddNodeOpts, TreeOperations, TreeRowLike } from './types.js'

import { collectBranchIds } from './compute-drop-target.js'
import { isFolderNameConflict } from './folder-errors.js'
import { optimisticAddFields } from './optimistic-fields.js'
import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'
import { appendSubtreeRow, updateSubtreeRows } from './subtree-cache.js'

function useAddNode<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(context: TreeCommandContext<TOps, TRow, TNode>) {
  const { descriptor, nodesRef, pending, notifyError } = context
  const client = useApolloClient()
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
      const settle = pending.track(tempId, () =>
        notifyError(descriptor.messages.addFailed),
      )!

      return settle(
        client.mutate({
          mutation: descriptor.operations.add,
          variables: descriptor.buildAddVariables(fields),
          optimisticResponse: descriptor.buildAddOptimistic({
            rowId: tempId,
            ...fields,
          }),
          update(cache, { data }) {
            const newRow = descriptor.readAddedRow(data)
            if (!newRow) return
            appendSubtreeRow(cache, descriptor, newRow)
          },
        }),
      )
    },
    [client, descriptor, nodesRef, pending, notifyError],
  )
}

/** Add, rename and delete commands for a tree, with optimistic cache writes. */
export function useTreeEditCommands<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(context: TreeCommandContext<TOps, TRow, TNode>) {
  const { descriptor, nodesRef, pending, notifyError } = context
  const client = useApolloClient()
  const addNode = useAddNode(context)

  const deleteNode = useCallback(
    async (nodeId: string) => {
      if (pending.ids.has(nodeId)) return
      await client
        .mutate({
          mutation: descriptor.operations.remove,
          variables: descriptor.buildDeleteVariables(nodeId),
          optimisticResponse: descriptor.buildDeleteOptimistic(nodeId),
          update(cache) {
            updateSubtreeRows(cache, descriptor, ROOT_SUBTREE_VARS, (rows) => {
              const removedIds = collectBranchIds(rows, nodeId)
              return rows.filter((n) => !removedIds.has(n.rowId))
            })
          },
        })
        .catch((error: unknown) => {
          notifyError(descriptor.messages.deleteFailed)
          throw error
        })
    },
    [client, descriptor, pending, notifyError],
  )

  const setNodeName = useCallback(
    (nodeId: string, name: string) => {
      const current = nodesRef.current.find((n) => n.rowId === nodeId)
      const result = client.mutate({
        mutation: descriptor.operations.rename,
        variables: descriptor.buildRenameVariables(nodeId, name),
        optimisticResponse: current
          ? descriptor.buildRenameOptimistic(current, name)
          : undefined,
      })
      result.catch((error: unknown) =>
        notifyError(
          isFolderNameConflict(error)
            ? errorMessages.FOLDER_NAME_CONFLICT
            : descriptor.messages.renameFailed,
        ),
      )
      return result
    },
    [client, descriptor, nodesRef, notifyError],
  )

  return { addNode, deleteNode, setNodeName }
}
