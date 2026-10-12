'use client'

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { useQuery } from '@apollo/client/react'
import { ListTree } from 'lucide-react'

import type {
  TreeLocationNode,
  TreeLocationSource,
} from '#editor/tree-location'
import type { CollectionSchema } from '#schema/collection.js'
import type { TreeDataSource } from '#ui/tree'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import { COLLECTION_PAGE_MAX } from '#content/collections/page-reader.js'
import {
  type CollectionTreeNode,
  toTree,
  treeOfPath,
} from '#content/collections/tree.js'

import { CollectionTreeLocationsQuery } from './operations.js'

const ROOT_ID = 'root'

interface LocationItem {
  id: string
  title: string
  tree: { ids: string[] } | null
}

/** The draft tree as a tree data source, each item below the nearest listed item above it. */
function locationSource(
  items: readonly LocationItem[],
): TreeDataSource<TreeLocationNode> {
  const nodes = new Map<string, TreeLocationNode>()
  const children = new Map<string, string[]>()
  const place = (
    branch: readonly CollectionTreeNode<LocationItem>[],
    parentId: string | null,
  ) => {
    children.set(
      parentId ?? ROOT_ID,
      branch.map(({ item }) => item.id),
    )
    for (const { item, children: below } of branch) {
      nodes.set(item.id, {
        id: item.id,
        parentId,
        hasChildren: below.length > 0,
        name: item.title,
        slug: null,
        nodeType: 'item',
      })
      place(below, item.id)
    }
  }
  place(toTree(items), null)
  return {
    getChildren: (parentId) => children.get(parentId) ?? [],
    getParent: (nodeId) => nodes.get(nodeId)?.parentId ?? null,
    getNode: (nodeId) => nodes.get(nodeId) ?? null,
  }
}

const anywhere = () => true

/** The draft tree of a tree collection as a location picker, read in tree order page after page; null until every page is read, and while `skip`. */
export function useCollectionLocation(
  collection: CollectionSchema,
  skip: boolean,
) {
  const variables = useMemo(
    () => ({ collection: collection.name, first: COLLECTION_PAGE_MAX }),
    [collection.name],
  )
  const { data, error, fetchMore } = useQuery(CollectionTreeLocationsQuery, {
    variables,
    skip,
    fetchPolicy: 'network-only',
  })
  const rows = useCompactNodes(data?.collectionItemsList)
  const [exhausted, setExhausted] = useState(false)
  const fetchAfter = useCallback(
    async (after: string) => {
      const page = await fetchMore({ variables: { ...variables, after } })
      const read = page.data?.collectionItemsList?.length ?? 0
      startTransition(() => setExhausted(read < COLLECTION_PAGE_MAX))
    },
    [fetchMore, variables],
  )
  const hasNextPage =
    !exhausted && rows.length > 0 && rows.length % COLLECTION_PAGE_MAX === 0
  const { loadMore, loadingMore } = useConnectionPagination(
    { pageInfo: { hasNextPage, endCursor: rows.at(-1)?.rowId ?? null } },
    fetchAfter,
  )
  useEffect(() => {
    if (hasNextPage && !loadingMore) void loadMore()
  }, [hasNextPage, loadingMore, loadMore])

  const location = useMemo<TreeLocationSource | null>(
    () =>
      data && !hasNextPage
        ? {
            dataSource: locationSource(
              rows.map((row) => ({
                id: row.rowId,
                title: row.draftTitle ?? '',
                tree: treeOfPath(row.treePath),
              })),
            ),
            rootIcon: <ListTree />,
            getNodeIcon: () => collection.icon ?? null,
            isNodeSelectable: anywhere,
          }
        : null,
    [data, hasNextPage, rows, collection.icon],
  )
  return { location, locationError: error }
}
