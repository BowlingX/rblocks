import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react'

import { useMutation, useQuery } from '@apollo/client/react'
import { generateKeyBetween } from 'fractional-indexing'

import type { FetchSubtreeQuery as FetchSubtreeQueryType } from '../../gql/graphql.js'
import type { TreeDropEvent } from '../../ui/tree/tree-context.js'

import {
  type DocumentTreeNode,
  createDocumentTreeDataSource,
} from './data-source.js'
import {
  AddTreeNodeMutation,
  DeleteTreeNodeMutation,
  FetchSubtreeQuery,
  MoveTreeNodeMutation,
  ReorderTreeNodeMutation,
} from './operations.js'

type TreeNodes = NonNullable<FetchSubtreeQueryType['fetchSubtree']>['nodes']

function usePendingIds() {
  const idsRef = useRef(new Set<string>())
  const listenersRef = useRef(new Set<() => void>())

  const notify = useCallback(() => {
    for (const listener of listenersRef.current) listener()
  }, [])

  const subscribe = useCallback((listener: () => void) => {
    listenersRef.current.add(listener)
    return () => listenersRef.current.delete(listener)
  }, [])

  const snapshot = useSyncExternalStore(subscribe, () => idsRef.current)

  const add = useCallback(
    (id: string) => {
      if (idsRef.current.has(id)) return
      idsRef.current = new Set(idsRef.current).add(id)
      notify()
    },
    [notify],
  )

  const remove = useCallback(
    (id: string) => {
      const next = new Set(idsRef.current)
      next.delete(id)
      idsRef.current = next
      notify()
    },
    [notify],
  )

  return { ids: snapshot, add, remove }
}

function findNode(nodes: TreeNodes, nodeId: string) {
  return nodes.find((n) => n?.rowId === nodeId)
}

function getSiblings(
  nodes: TreeNodes,
  parentId: string | null,
  excludeId?: string,
) {
  return nodes
    .filter(
      (n) => n && (n.parentId ?? null) === parentId && n.rowId !== excludeId,
    )
    .map((n) => n!.orderIndex)
    .toSorted()
}

function computeSortPath(
  nodes: TreeNodes,
  parentId: string | null,
  orderIndex: string,
) {
  if (!parentId) return orderIndex
  const parent = findNode(nodes, parentId)
  return (parent?.sortPath ?? '') + '/' + orderIndex
}

export function useDocumentTree(rootId?: string) {
  const queryVars = useMemo(() => ({ rootId: rootId ?? null }), [rootId])
  const pending = usePendingIds()

  const { data, loading } = useQuery(FetchSubtreeQuery, {
    variables: queryVars,
  })

  const nodesRef = useRef<TreeNodes>([])
  nodesRef.current = data?.fetchSubtree?.nodes ?? []

  const dataSource = useMemo(() => {
    if (!data?.fetchSubtree?.nodes) return null
    return createDocumentTreeDataSource(
      data.fetchSubtree.nodes.filter(
        (n): n is NonNullable<typeof n> => n != null,
      ),
    )
  }, [data])

  const [addTreeNodeMutation] = useMutation(AddTreeNodeMutation)
  const [moveTreeNodeMutation] = useMutation(MoveTreeNodeMutation)
  const [reorderTreeNodeMutation] = useMutation(ReorderTreeNodeMutation)
  const [deleteTreeNodeMutation] = useMutation(DeleteTreeNodeMutation)

  const addNode = useCallback(
    (parentId: string | null, slug: string, opts?: { metadata?: unknown }) => {
      const nodes = nodesRef.current
      const tempId = crypto.randomUUID()
      const siblings = getSiblings(nodes, parentId)
      const orderIndex = generateKeyBetween(siblings.at(-1) ?? null, null)
      const sortPath = computeSortPath(nodes, parentId, orderIndex)

      pending.add(tempId)

      addTreeNodeMutation({
        variables: {
          parentId,
          slug,
          orderIndex,
          metadata: opts?.metadata ?? {},
        },
        optimisticResponse: {
          addTreeNode: {
            __typename: 'AddTreeNodePayload' as const,
            result: {
              __typename: 'DocumentTree' as const,
              rowId: tempId,
              parentId,
              slug,
              slugPath: slug,
              orderIndex,
              sortPath,
              metadata: opts?.metadata ?? {},
              documentId: null,
            },
          },
        },
        update(cache, { data: result }) {
          const newNode = result?.addTreeNode?.result
          if (!newNode) return

          cache.updateQuery(
            { query: FetchSubtreeQuery, variables: queryVars },
            (prev) => {
              if (!prev?.fetchSubtree) return prev
              return {
                ...prev,
                fetchSubtree: {
                  ...prev.fetchSubtree,
                  nodes: [...prev.fetchSubtree.nodes, newNode],
                },
              }
            },
          )
        },
        onCompleted() {
          pending.remove(tempId)
        },
        onError() {
          pending.remove(tempId)
        },
      })
    },
    [addTreeNodeMutation, queryVars, pending],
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

      moveTreeNodeMutation({
        variables: { nodeId, newParentId, newOrderIndex: orderIndex },
        optimisticResponse: {
          moveTreeNode: {
            __typename: 'MoveTreeNodePayload' as const,
            result: {
              __typename: 'DocumentTree' as const,
              rowId: nodeId,
              parentId: newParentId,
              slug: currentNode?.slug ?? '',
              slugPath: currentNode?.slugPath ?? '',
              orderIndex,
              sortPath,
              metadata: currentNode?.metadata ?? {},
              documentId: currentNode?.documentId ?? null,
            },
          },
        },
        update(cache, { data: result }) {
          const movedNode = result?.moveTreeNode?.result
          if (!movedNode) return

          cache.updateQuery(
            { query: FetchSubtreeQuery, variables: queryVars },
            (prev) => {
              if (!prev?.fetchSubtree) return prev
              return {
                ...prev,
                fetchSubtree: {
                  ...prev.fetchSubtree,
                  nodes: prev.fetchSubtree.nodes.map((n) =>
                    n?.rowId === nodeId
                      ? {
                          ...n,
                          parentId: movedNode.parentId,
                          orderIndex: movedNode.orderIndex,
                          sortPath: movedNode.sortPath,
                        }
                      : n,
                  ),
                },
              }
            },
          )
        },
        refetchQueries: [{ query: FetchSubtreeQuery, variables: queryVars }],
        onCompleted() {
          if (isCrossParent) pending.remove(nodeId)
        },
        onError() {
          if (isCrossParent) pending.remove(nodeId)
        },
      })
    },
    [moveTreeNodeMutation, queryVars, pending],
  )

  const reorderNode = useCallback(
    (nodeId: string, newOrderIndex: string) => {
      if (pending.ids.has(nodeId)) return

      reorderTreeNodeMutation({
        variables: { nodeId, newOrderIndex },
        refetchQueries: [{ query: FetchSubtreeQuery, variables: queryVars }],
      })
    },
    [reorderTreeNodeMutation, queryVars, pending],
  )

  const deleteNode = useCallback(
    (nodeId: string) => {
      if (pending.ids.has(nodeId)) return

      deleteTreeNodeMutation({
        variables: { nodeId },
        optimisticResponse: {
          deleteTreeNode: {
            __typename: 'DeleteTreeNodePayload' as const,
            result: nodeId,
          },
        },
        update(cache) {
          cache.updateQuery(
            { query: FetchSubtreeQuery, variables: queryVars },
            (prev) => {
              if (!prev?.fetchSubtree) return prev
              const removedIds = new Set<string>()

              function collectDescendants(id: string) {
                removedIds.add(id)
                for (const n of prev!.fetchSubtree!.nodes) {
                  if (n?.parentId === id) collectDescendants(n.rowId)
                }
              }
              collectDescendants(nodeId)

              return {
                ...prev,
                fetchSubtree: {
                  ...prev.fetchSubtree,
                  nodes: prev.fetchSubtree.nodes.filter(
                    (n) => n && !removedIds.has(n.rowId),
                  ),
                },
              }
            },
          )
        },
      })
    },
    [deleteTreeNodeMutation, queryVars, pending],
  )

  const handleDrop = useCallback(
    (event: TreeDropEvent) => {
      if (event.kind !== 'move') return
      if (pending.ids.has(event.draggedId)) return

      const { draggedId, targetId, position } = event
      const nodes = nodesRef.current

      if (position === 'inside') {
        const siblings = getSiblings(nodes, targetId, draggedId)
        const orderIndex = generateKeyBetween(siblings.at(-1) ?? null, null)
        moveNode(draggedId, targetId, orderIndex)
        return
      }

      const targetNode = findNode(nodes, targetId)
      const targetParentId = targetNode?.parentId ?? null
      const targetOrder = targetNode?.orderIndex
      const siblings = getSiblings(nodes, targetParentId, draggedId)
      const targetIdx = siblings.indexOf(targetOrder ?? '')

      const before =
        position === 'before'
          ? (siblings[targetIdx - 1] ?? null)
          : (targetOrder ?? null)
      const after =
        position === 'before'
          ? (targetOrder ?? null)
          : (siblings[targetIdx + 1] ?? null)
      const orderIndex = generateKeyBetween(before, after)

      moveNode(draggedId, targetParentId, orderIndex)
    },
    [moveNode, pending],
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
    deleteNode,
    handleDrop,
    isPending,
  } as const
}

export type { DocumentTreeNode }
