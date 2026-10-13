'use client'

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { useQuery } from '@apollo/client/react'

import type { TreeLocationNode } from '#editor/tree-location'
import type { DocumentStatus } from '#gql/graphql.js'
import type { TreeDataSource } from '#ui/tree'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import { COLLECTION_PAGE_MAX } from '#content/collections/page-reader.js'
import { toTree, treeOfPath } from '#content/collections/tree.js'

import { useRefetchOnCollectionChange } from './collection-versions.js'
import { CollectionTreeNodesQuery } from './operations.js'

const ROOT_ID = 'root'

/** An item of a collection's draft tree, as the location and reference pickers show it. */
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

/** The rows as a tree data source, each item below the nearest listed item above it. */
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

/** Reads every page of the collection's draft tree in tree order, one after another; `complete` once the last page is in. */
function useAllTreeRows(collection: string, skip: boolean, paused: boolean) {
  const variables = useMemo(
    () => ({ collection, first: COLLECTION_PAGE_MAX }),
    [collection],
  )
  const { data, error, fetchMore, refetch } = useQuery(
    CollectionTreeNodesQuery,
    { variables, skip },
  )
  useRefetchOnCollectionChange(collection, refetch, skip || paused)
  const rows = useCompactNodes(data?.collectionItemsList)
  const last = rows.at(-1)?.rowId ?? null
  const [endedAfter, setEndedAfter] = useState<string | null>(null)
  const fetchAfter = useCallback(
    async (after: string) => {
      const page = await fetchMore({ variables: { ...variables, after } })
      const read = page.data?.collectionItemsList?.length ?? 0
      if (read < COLLECTION_PAGE_MAX) {
        startTransition(() => setEndedAfter(after))
      }
    },
    [fetchMore, variables],
  )
  const hasNextPage =
    last !== null &&
    last !== endedAfter &&
    rows.length % COLLECTION_PAGE_MAX === 0
  const { loadMore, loadingMore } = useConnectionPagination(
    { pageInfo: { hasNextPage, endCursor: last } },
    fetchAfter,
  )
  useEffect(() => {
    if (hasNextPage && !loadingMore) void loadMore()
  }, [hasNextPage, loadingMore, loadMore])
  return { rows, complete: Boolean(data) && !hasNextPage, error }
}

/** `source` while there is one, else the last one shown for the same collection. */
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

/** The draft tree of a tree collection, read in tree order page after page and shared through the cache; null until every page is read, and while `skip`. It reads again when the collection changes, unless `paused` (then once it resumes), keeping the last complete tree until its pages are read again. */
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
