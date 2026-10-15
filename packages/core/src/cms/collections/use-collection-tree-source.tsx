'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'

import type { TreeLocationNode } from '#editor/tree-location'
import type { DocumentStatus } from '#gql/graphql.js'
import type { TreeDataSource } from '#ui/tree'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import { PAGE_MAX } from '#content/page.js'
import { toTree, treeOfPath } from '#content/tree.js'

import { useRefetchOnCollectionChange } from './collection-versions.js'
import { CollectionTreeNodesQuery } from './operations.js'

const ROOT_ID = 'root'

/** A draft tree item as the location and reference pickers show it. */
export interface ItemTreeNode extends TreeLocationNode {
  status: DocumentStatus
  /** The ids from the root down to the item, the item last. */
  pathIds: string[]
}

interface TreeRow {
  rowId: string
  draftTitle?: string | null
  status?: DocumentStatus | null
  treePath?: readonly (string | null)[] | null
}

function treeSource(rows: readonly TreeRow[]): TreeDataSource<ItemTreeNode> {
  const nodes = new Map<string, ItemTreeNode>()
  const children = new Map<string, string[]>()
  const branches = toTree(
    rows.map((row) => ({
      ...row,
      id: row.rowId,
      tree: treeOfPath(row.treePath),
    })),
  )
  const place = (branch: typeof branches, parentId: string | null) => {
    children.set(
      parentId ?? ROOT_ID,
      branch.map(({ item }) => item.id),
    )
    for (const { item, children: below } of branch) {
      nodes.set(item.id, {
        id: item.id,
        parentId,
        hasChildren: below.length > 0,
        name: item.draftTitle ?? '',
        slug: null,
        nodeType: 'item',
        status: item.status ?? 'draft',
        pathIds: item.tree?.ids ?? [item.id],
      })
      place(below, item.id)
    }
  }
  place(branches, null)
  return {
    getChildren: (parentId) => children.get(parentId) ?? [],
    getParent: (nodeId) => nodes.get(nodeId)?.parentId ?? null,
    getNode: (nodeId) => nodes.get(nodeId) ?? null,
  }
}

/** Where auto-loading stopped: the cursor that returned a short page, or failed with `error`. */
interface PageStop {
  collection: string
  after: string
  error?: Error
}

const NOT_STOPPED = { after: null, error: undefined }

const canPageOn = (
  rows: readonly TreeRow[],
  last: string | null,
  stoppedAfter: string | null,
) => last !== null && last !== stoppedAfter && rows.length % PAGE_MAX === 0

function pagingState(
  rows: readonly TreeRow[],
  stopped: { after: string | null; error?: Error | undefined },
  loaded: boolean,
) {
  const last = rows.at(-1)?.rowId ?? null
  const hasNextPage = canPageOn(rows, last, stopped.after)
  const pageError = stopped.after === last ? stopped.error : undefined
  return {
    last,
    hasNextPage,
    pageError,
    complete: loaded && !hasNextPage && !pageError,
  }
}

function useAllTreeRows(collection: string, skip: boolean, paused: boolean) {
  const variables = useMemo(
    () => ({ collection, first: PAGE_MAX }),
    [collection],
  )
  const { data, error, fetchMore, refetch } = useQuery(
    CollectionTreeNodesQuery,
    { variables, skip },
  )
  const [stop, setStop] = useState<PageStop | null>(null)
  const refetchAll = useCallback(() => {
    setStop(null)
    return refetch()
  }, [refetch])
  useRefetchOnCollectionChange(collection, refetchAll, skip || paused)
  const rows = useCompactNodes(data?.collectionItemsList)
  const fetchAfter = useCallback(
    async (after: string) => {
      try {
        const page = await fetchMore({ variables: { ...variables, after } })
        const read = page.data?.collectionItemsList?.length ?? 0
        if (read < PAGE_MAX) setStop({ collection, after })
      } catch (failure) {
        const pageError =
          failure instanceof Error ? failure : new Error(String(failure))
        setStop({ collection, after, error: pageError })
      }
    },
    [fetchMore, variables, collection],
  )
  const { last, hasNextPage, pageError, complete } = pagingState(
    rows,
    stop?.collection === collection ? stop : NOT_STOPPED,
    Boolean(data),
  )
  const { loadMore, loadingMore } = useConnectionPagination(
    { pageInfo: { hasNextPage, endCursor: last } },
    fetchAfter,
  )
  useEffect(() => {
    if (hasNextPage && !loadingMore) void loadMore()
  }, [hasNextPage, loadingMore, loadMore])
  return { rows, complete, error: error ?? pageError }
}

function useLastSource(
  collection: string,
  source: TreeDataSource<ItemTreeNode> | null,
) {
  const [shown, setShown] = useState<{
    collection: string
    source: TreeDataSource<ItemTreeNode>
  } | null>(null)
  if (source && shown?.source !== source) {
    setShown({ collection, source })
  }
  return source ?? (shown?.collection === collection ? shown.source : null)
}

/** A tree collection's draft tree; null until every page is read and while `skip`. Rereads on changes unless `paused`. */
export function useCollectionTreeSource(
  collection: string,
  skip: boolean,
  paused = false,
) {
  const { rows, complete, error } = useAllTreeRows(collection, skip, paused)
  const source = useMemo(
    () => (complete ? treeSource(rows) : null),
    [complete, rows],
  )
  return { dataSource: useLastSource(collection, source), error }
}
