import { useCallback, useEffect, useRef } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { useToast } from '#ui/toast'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { usePendingIds } from './use-pending-ids.js'
import { useTreeChangeSubscription } from './use-tree-change-subscription.js'
import { useTreeData } from './use-tree-data.js'
import { useTreeEditCommands } from './use-tree-edit-commands.js'
import { useTreeMoveCommands } from './use-tree-move-commands.js'

export function useTree<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(descriptor: TreeDescriptor<TOps, TRow, TNode>, rootId?: string) {
  const intl = useIntl()
  const toast = useToast()
  const notifyError = useCallback(
    (message: MessageDescriptor) => {
      toast.add({ title: intl.formatMessage(message), type: 'error' })
    },
    [intl, toast],
  )
  const pending = usePendingIds()
  const { queryVars, loading, allNodes, dataSource } = useTreeData(
    descriptor,
    rootId,
  )

  const nodesRef = useRef<TRow[]>(allNodes)
  useEffect(() => {
    nodesRef.current = allNodes
  }, [allNodes])

  useTreeChangeSubscription(descriptor, queryVars)

  const context = { descriptor, queryVars, nodesRef, pending, notifyError }
  const edit = useTreeEditCommands(context)
  const move = useTreeMoveCommands(context)

  const isPending = useCallback(
    (nodeId: string) => pending.ids.has(nodeId),
    [pending],
  )

  return { dataSource, loading, ...edit, ...move, isPending } as const
}
