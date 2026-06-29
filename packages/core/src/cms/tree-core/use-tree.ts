import { useCallback, useEffect, useRef } from 'react'

import { useMutation } from '@apollo/client/react'
import { generateKeyBetween } from 'fractional-indexing'
import { type MessageDescriptor, useIntl } from 'react-intl'

import type { TreeDropEvent } from '#/ui/tree/tree-context.jsx'
import type { TreeNode } from '#/ui/tree/tree-data-source.js'

import { useToast } from '#ui/toast'

import {
  computeDropTarget,
  findNode,
  getSiblings,
} from './compute-drop-target.js'
import { computeSortPath } from './compute-sort-path.js'
import {
  type AddNodeOpts,
  type TreeDescriptor,
  type TreeOperations,
  type TreeRowLike,
} from './types.js'
import { usePendingIds } from './use-pending-ids.js'
import { useTreeData } from './use-tree-data.js'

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
  const { queryVars, loading, subscribeToMore, allNodes, dataSource } =
    useTreeData(descriptor, rootId)

  const nodesRef = useRef<TRow[]>(allNodes)
  useEffect(() => {
    nodesRef.current = allNodes
  }, [allNodes])

  useEffect(() => {
    return subscribeToMore({
      document: descriptor.operations.subscription,
      updateQuery: (prev, { subscriptionData }) => {
        const change = descriptor.readChange(subscriptionData.data)
        if (!change) return prev
        const existing = descriptor.readSubtreeRows(prev)
        if (existing === undefined) return prev

        if (change.event === 'delete') {
          const deletedId = change.id
          if (!deletedId) return prev
          const nodes = existing.filter((n) => n.rowId !== deletedId)
          if (nodes.length === existing.length) return prev
          return descriptor.writeSubtreeRows(prev, nodes)
        }

        const row = change.row
        if (!row) return prev
        switch (change.event) {
          case 'create':
            if (existing.some((n) => n.rowId === row.rowId)) return prev
            return descriptor.writeSubtreeRows(prev, [...existing, row])
          case 'update':
            return descriptor.writeSubtreeRows(
              prev,
              existing.map((n) => (n.rowId === row.rowId ? row : n)),
            )
          default:
            return prev
        }
      },
    })
  }, [subscribeToMore, descriptor])

  const [addMutation] = useMutation(descriptor.operations.add)
  const [moveMutation] = useMutation(descriptor.operations.move)
  const [reorderMutation] = useMutation(descriptor.operations.reorder)
  const [deleteMutation] = useMutation(descriptor.operations.remove)
  const [renameMutation] = useMutation(descriptor.operations.rename)

  const addNode = useCallback(
    (parentId: string | null, slug: string, opts?: AddNodeOpts) => {
      const nodes = nodesRef.current
      const tempId = crypto.randomUUID()
      const siblings = getSiblings(nodes, parentId)
      const orderIndex = generateKeyBetween(siblings.at(-1) ?? null, null)
      const sortPath = computeSortPath(nodes, parentId, orderIndex)
      const nodeType = opts?.nodeType ?? 'document'
      const isFolder = nodeType === 'folder'
      const type = isFolder ? null : (opts?.type ?? null)
      const documentId = isFolder ? null : (opts?.documentId ?? null)
      const slugPath = isFolder
        ? null
        : (descriptor.computeOptimisticSlugPath?.(nodes, parentId, slug) ??
          slug)

      pending.add(tempId)

      return addMutation({
        variables: descriptor.buildAddVariables({
          parentId,
          slug,
          orderIndex,
          name: opts?.name ?? '',
          type,
          documentId,
          nodeType,
        }),
        optimisticResponse: descriptor.buildAddOptimistic({
          rowId: tempId,
          parentId,
          slug,
          orderIndex,
          sortPath,
          name: opts?.name ?? '',
          nodeType,
          slugPath,
          type,
          documentId,
        }),
        update(cache, { data }) {
          const newRow = descriptor.readAddedRow(data)
          if (!newRow) return
          cache.updateQuery(
            { query: descriptor.operations.fetchSubtree, variables: queryVars },
            (prev) => {
              const existing = descriptor.readSubtreeRows(prev)
              if (existing === undefined) return prev
              return descriptor.writeSubtreeRows(prev, [...existing, newRow])
            },
          )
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
    [addMutation, descriptor, queryVars, pending, notifyError],
  )

  const moveNode = useCallback(
    (nodeId: string, newParentId: string | null, newOrderIndex?: string) => {
      if (pending.ids.has(nodeId)) return

      const nodes = nodesRef.current
      const currentNode = findNode(nodes, nodeId)
      const currentParentId = currentNode?.parentId ?? null
      const isCrossParent = currentParentId !== newParentId

      const orderIndex =
        newOrderIndex ??
        generateKeyBetween(getSiblings(nodes, newParentId).at(-1) ?? null, null)

      if (isCrossParent) pending.add(nodeId)
      const sortPath = computeSortPath(nodes, newParentId, orderIndex)

      moveMutation({
        variables: descriptor.buildMoveVariables(
          nodeId,
          newParentId,
          orderIndex,
        ),
        optimisticResponse: currentNode
          ? descriptor.buildMoveOptimistic({
              rowId: nodeId,
              parentId: newParentId,
              slug: currentNode.slug ?? '',
              orderIndex,
              sortPath,
              name: currentNode.name,
              nodeType: currentNode.nodeType,
              slugPath:
                descriptor.computeOptimisticSlugPath?.(
                  nodes,
                  newParentId,
                  currentNode.slug ?? '',
                ) ??
                currentNode.slug ??
                null,
              type: currentNode.type ?? null,
              documentId: currentNode.documentId ?? null,
            })
          : undefined,
        refetchQueries: [
          { query: descriptor.operations.fetchSubtree, variables: queryVars },
        ],
        onCompleted() {
          if (isCrossParent) pending.remove(nodeId)
        },
        onError() {
          if (isCrossParent) pending.remove(nodeId)
          notifyError(descriptor.messages.moveFailed)
        },
      })
    },
    [moveMutation, descriptor, queryVars, pending, notifyError],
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

  const deleteNode = useCallback(
    (nodeId: string) => {
      if (pending.ids.has(nodeId)) return
      deleteMutation({
        variables: descriptor.buildDeleteVariables(nodeId),
        optimisticResponse: descriptor.buildDeleteOptimistic(nodeId),
        update(cache) {
          const removedIds = new Set<string>()
          const collectDescendants = (id: string) => {
            removedIds.add(id)
            for (const n of nodesRef.current) {
              if (n.parentId === id) collectDescendants(n.rowId)
            }
          }
          collectDescendants(nodeId)

          cache.updateQuery(
            { query: descriptor.operations.fetchSubtree, variables: queryVars },
            (prev) => {
              const existing = descriptor.readSubtreeRows(prev)
              if (existing === undefined) return prev
              const kept = existing.filter((n) => !removedIds.has(n.rowId))
              return descriptor.writeSubtreeRows(prev, kept)
            },
          )
        },
        onError() {
          notifyError(descriptor.messages.deleteFailed)
        },
      })
    },
    [deleteMutation, descriptor, queryVars, pending, notifyError],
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
    [moveNode, pending],
  )

  const setNodeName = useCallback(
    (nodeId: string, name: string) => {
      const current = nodesRef.current.find((n) => n.rowId === nodeId)
      return renameMutation({
        variables: descriptor.buildRenameVariables(nodeId, name),
        optimisticResponse: current
          ? descriptor.buildRenameOptimistic(current, name)
          : undefined,
        onError() {
          notifyError(descriptor.messages.renameFailed)
        },
      })
    },
    [renameMutation, descriptor, notifyError],
  )

  const isPending = useCallback(
    (nodeId: string) => pending.ids.has(nodeId),
    [pending],
  )

  return {
    dataSource,
    loading,
    addNode,
    moveNode,
    reorderNode,
    setNodeName,
    deleteNode,
    handleDrop,
    isPending,
  } as const
}
