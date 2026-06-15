import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'

import { useMutation, useQuery } from '@apollo/client/react'
import { generateKeyBetween } from 'fractional-indexing'
import { type MessageDescriptor, useIntl } from 'react-intl'

import type { TreeDropEvent } from '#/ui/tree/tree-context.jsx'
import type {
  DocumentTreeRowFragment as DocumentTreeRow,
  FetchSubtreeQuery as FetchSubtreeQueryResult,
} from '#gql/graphql.js'

import { type FragmentType, makeFragmentData } from '#gql/fragment-masking.js'
import { useToast } from '#ui/toast'

import {
  type DocumentTreeNode,
  createDocumentTreeDataSource,
} from './data-source.js'
import {
  AddTreeNodeMutation,
  DeleteTreeNodeMutation,
  DocumentTreeChangedSubscription,
  DocumentTreeRowFragment,
  FetchSubtreeQuery,
  MoveTreeNodeMutation,
  RenameTreeNodeMutation,
  ReorderTreeNodeMutation,
} from './operations.js'
import { messages } from './use-document-tree.lang.js'

type TreeNodes = DocumentTreeRow[]
type DocumentTreeRowRef = FragmentType<typeof DocumentTreeRowFragment>

function unmaskRows(
  refs: ReadonlyArray<DocumentTreeRowRef | null | undefined>,
): TreeNodes {
  return refs.filter((r): r is DocumentTreeRowRef => r != null) as TreeNodes
}

function maskRow<T extends DocumentTreeRow>(row: T) {
  return makeFragmentData(row, DocumentTreeRowFragment) as T extends {
    __typename?: 'DocumentFolder'
  }
    ? Extract<DocumentTreeRowRef, { __typename?: 'DocumentFolder' }>
    : Extract<DocumentTreeRowRef, { __typename?: 'PageNode' }>
}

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

  return useMemo(
    () => ({ ids: snapshot, add, remove }),
    [snapshot, add, remove],
  )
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

function computeOptimisticSlugPath(
  nodes: TreeNodes,
  parentId: string | null,
  slug: string,
) {
  const parts: string[] = []
  let cursor: string | null = parentId
  while (cursor) {
    const node = findNode(nodes, cursor)
    if (!node) break
    if (node.__typename === 'PageNode' && node.slug) {
      parts.unshift(node.slug)
    }
    cursor = node.parentId ?? null
  }
  parts.push(slug)
  return parts.join('/')
}

export function useDocumentTree(rootId?: string) {
  const intl = useIntl()
  const toast = useToast()
  const notifyError = useCallback(
    (descriptor: MessageDescriptor) => {
      toast.add({ title: intl.formatMessage(descriptor), type: 'error' })
    },
    [intl, toast],
  )
  const queryVars = useMemo(() => ({ rootId: rootId ?? null }), [rootId])
  const pending = usePendingIds()

  const { data, loading, subscribeToMore } = useQuery(FetchSubtreeQuery, {
    variables: queryVars,
  })

  useEffect(() => {
    return subscribeToMore({
      document: DocumentTreeChangedSubscription,
      updateQuery: (prev, { subscriptionData }) => {
        const change = subscriptionData.data?.documentTreeChanged
        if (!change) return prev as FetchSubtreeQueryResult
        const existing = (prev.fetchSubtree?.nodes ?? []) as TreeNodes

        if (change.event === 'delete') {
          const deletedId = change.id
          if (!deletedId) return prev as FetchSubtreeQueryResult
          const nodes = existing.filter((n) => n.rowId !== deletedId)
          if (nodes.length === existing.length) {
            return prev as FetchSubtreeQueryResult
          }
          return {
            ...prev,
            fetchSubtree: { ...prev.fetchSubtree, nodes },
          } as FetchSubtreeQueryResult
        }

        const row = change.row as { rowId: string } | undefined
        if (!row) return prev as FetchSubtreeQueryResult
        switch (change.event) {
          case 'create':
            if (existing.some((n) => n.rowId === row.rowId)) {
              return prev as FetchSubtreeQueryResult
            }
            return {
              ...prev,
              fetchSubtree: {
                ...prev.fetchSubtree,
                nodes: [...existing, row],
              },
            } as FetchSubtreeQueryResult
          case 'update':
            return {
              ...prev,
              fetchSubtree: {
                ...prev.fetchSubtree,
                nodes: existing.map((n) => (n.rowId === row.rowId ? row : n)),
              },
            } as FetchSubtreeQueryResult
          default:
            return prev as FetchSubtreeQueryResult
        }
      },
    })
  }, [subscribeToMore])

  const allNodes = useMemo<TreeNodes>(
    () => unmaskRows(data?.fetchSubtree?.nodes ?? []),
    [data],
  )

  const nodesRef = useRef<TreeNodes>([])
  nodesRef.current = allNodes

  const dataSource = useMemo(() => {
    if (!data?.fetchSubtree?.nodes) return null
    return createDocumentTreeDataSource(allNodes)
  }, [data, allNodes])

  const [addTreeNodeMutation] = useMutation(AddTreeNodeMutation)
  const [moveTreeNodeMutation] = useMutation(MoveTreeNodeMutation)
  const [reorderTreeNodeMutation] = useMutation(ReorderTreeNodeMutation)
  const [deleteTreeNodeMutation] = useMutation(DeleteTreeNodeMutation)

  const addNode = useCallback(
    (
      parentId: string | null,
      slug: string,
      opts?: {
        name?: string
        type?: string | null
        documentId?: string
        nodeType?: 'document' | 'folder'
      },
    ) => {
      const nodes = nodesRef.current
      const tempId = crypto.randomUUID()
      const siblings = getSiblings(nodes, parentId)
      const orderIndex = generateKeyBetween(siblings.at(-1) ?? null, null)
      const sortPath = computeSortPath(nodes, parentId, orderIndex)
      const nodeType = opts?.nodeType ?? 'document'
      const isFolder = nodeType === 'folder'
      const optimisticSlugPath = isFolder
        ? null
        : computeOptimisticSlugPath(nodes, parentId, slug)

      pending.add(tempId)

      return addTreeNodeMutation({
        variables: {
          parentId,
          slug,
          orderIndex,
          name: opts?.name ?? '',
          type: isFolder ? null : (opts?.type ?? null),
          documentId: isFolder ? null : (opts?.documentId ?? null),
          nodeType,
        },
        optimisticResponse: {
          addTreeNode: {
            __typename: 'AddTreeNodePayload' as const,
            result: maskRow(
              isFolder
                ? {
                    __typename: 'DocumentFolder' as const,
                    rowId: tempId,
                    parentId,
                    slug,
                    orderIndex,
                    sortPath,
                    name: opts?.name ?? '',
                    nodeType: 'folder',
                  }
                : {
                    __typename: 'PageNode' as const,
                    rowId: tempId,
                    parentId,
                    slug,
                    slugPath: optimisticSlugPath,
                    orderIndex,
                    sortPath,
                    name: opts?.name ?? '',
                    type: opts?.type ?? null,
                    documentId: opts?.documentId ?? null,
                    nodeType: 'document',
                  },
            ),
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
          notifyError(messages.addFailed)
        },
      })
    },
    [addTreeNodeMutation, queryVars, pending, notifyError],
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
        optimisticResponse: currentNode
          ? {
              moveTreeNode: {
                __typename: 'MoveTreeNodePayload' as const,
                result: maskRow(
                  currentNode.__typename === 'DocumentFolder'
                    ? {
                        __typename: 'DocumentFolder' as const,
                        rowId: nodeId,
                        parentId: newParentId,
                        slug: currentNode.slug,
                        orderIndex,
                        sortPath,
                        name: currentNode.name,
                        nodeType: 'folder',
                      }
                    : {
                        __typename: 'PageNode' as const,
                        rowId: nodeId,
                        parentId: newParentId,
                        slug: currentNode.slug,
                        slugPath: computeOptimisticSlugPath(
                          nodes,
                          newParentId,
                          currentNode.slug ?? '',
                        ),
                        orderIndex,
                        sortPath,
                        name: currentNode.name,
                        type:
                          currentNode.__typename === 'PageNode'
                            ? (currentNode.type ?? null)
                            : null,
                        documentId:
                          currentNode.__typename === 'PageNode'
                            ? (currentNode.documentId ?? null)
                            : null,
                        nodeType: 'document',
                      },
                ),
              },
            }
          : undefined,
        update(cache) {
          cache.updateQuery(
            { query: FetchSubtreeQuery, variables: queryVars },
            (prev) => prev,
          )
        },
        refetchQueries: [{ query: FetchSubtreeQuery, variables: queryVars }],
        onCompleted() {
          if (isCrossParent) pending.remove(nodeId)
        },
        onError() {
          if (isCrossParent) pending.remove(nodeId)
          notifyError(messages.moveFailed)
        },
      })
    },
    [moveTreeNodeMutation, queryVars, pending, notifyError],
  )

  const reorderNode = useCallback(
    (nodeId: string, newOrderIndex: string) => {
      if (pending.ids.has(nodeId)) return

      reorderTreeNodeMutation({
        variables: { nodeId, newOrderIndex },
        refetchQueries: [{ query: FetchSubtreeQuery, variables: queryVars }],
        onError() {
          notifyError(messages.reorderFailed)
        },
      })
    },
    [reorderTreeNodeMutation, queryVars, pending, notifyError],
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
          const removedIds = new Set<string>()
          const collectDescendants = (id: string) => {
            removedIds.add(id)
            for (const n of nodesRef.current) {
              if (n.parentId === id) collectDescendants(n.rowId)
            }
          }
          collectDescendants(nodeId)

          cache.updateQuery(
            { query: FetchSubtreeQuery, variables: queryVars },
            (prev) => {
              if (!prev?.fetchSubtree) return prev
              const kept = unmaskRows(prev.fetchSubtree.nodes).filter(
                (n) => !removedIds.has(n.rowId),
              )
              return {
                ...prev,
                fetchSubtree: {
                  ...prev.fetchSubtree,
                  nodes: kept.map((row) => maskRow(row)),
                },
              }
            },
          )
        },
        onError() {
          notifyError(messages.deleteFailed)
        },
      })
    },
    [deleteTreeNodeMutation, queryVars, pending, notifyError],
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

  const [renameTreeNodeMutation] = useMutation(RenameTreeNodeMutation)

  const setNodeName = useCallback(
    (nodeId: string, name: string) => {
      const current = nodesRef.current.find((n) => n.rowId === nodeId)

      return renameTreeNodeMutation({
        variables: { rowId: nodeId, name },
        optimisticResponse: current
          ? {
              renameTreeNodeName: {
                __typename: 'RenameTreeNodeNamePayload' as const,
                result: maskRow({ ...current, name }),
              },
            }
          : undefined,
        onError() {
          notifyError(messages.renameFailed)
        },
      })
    },
    [renameTreeNodeMutation, notifyError],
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

export type { DocumentTreeNode }
