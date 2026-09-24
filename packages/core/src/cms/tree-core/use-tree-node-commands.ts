import { useCallback } from 'react'

import { useApolloClient, useMutation } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { nextOrderIndex, orderIndexAfter } from '#cms/tree-order'

import type {
  CommandTreeDescriptor,
  TreeOperations,
  TreeRowLike,
} from './types.js'

import { findNode, getSiblings } from './compute-drop-target.js'
import { ROOT_SUBTREE_VARS } from './root-subtree-vars.js'

export interface TreeNodeSettings {
  name: string
  /** Null keeps the current slug; page-tree folders have none. */
  slug: string | null
  icon: string | null
}

/** Settings edits and duplication for the trees whose descriptor carries `commands`. */
export function useTreeNodeCommands<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(descriptor: CommandTreeDescriptor<TOps, TRow, TNode>) {
  const client = useApolloClient()
  const { commands } = descriptor
  const [updateMutation] = useMutation(commands.update)
  const [duplicateMutation] = useMutation(commands.duplicate)

  const updateNode = useCallback(
    (rowId: string, settings: TreeNodeSettings) =>
      updateMutation({ variables: { rowId, ...settings } }),
    [updateMutation],
  )

  const duplicateNode = useCallback(
    async (rowId: string) => {
      const query = descriptor.operations.fetchSubtree
      const rows =
        descriptor.readSubtreeRows(
          client.cache.readQuery({ query, variables: ROOT_SUBTREE_VARS }),
        ) ?? []
      const source = findNode(rows, rowId)
      const siblings = getSiblings(rows, source?.parentId ?? null)
      const orderIndex = source
        ? orderIndexAfter(siblings, source.orderIndex)
        : nextOrderIndex(siblings)
      const result = await duplicateMutation({
        variables: { rowId, orderIndex },
        update(cache, { data }) {
          const row = commands.readDuplicatedRow(data)
          if (!row) return
          cache.updateQuery({ query, variables: ROOT_SUBTREE_VARS }, (prev) => {
            const existing = descriptor.readSubtreeRows(prev)
            if (!prev || existing === undefined) return prev
            if (findNode(existing, row.rowId)) return prev
            return descriptor.writeSubtreeRows(prev, [...existing, row])
          })
        },
      })
      return commands.readDuplicatedRow(result.data)
    },
    [client, commands, descriptor, duplicateMutation],
  )

  return { updateNode, duplicateNode }
}
