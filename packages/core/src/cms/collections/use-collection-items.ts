'use client'

import { useEffect, useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { CollectionSchema } from '#schema/collection.js'
import type { SortingState } from '#ui/data-grid'

import { byOrderIndexAsc } from '#cms/document-variants/variant-order.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import { ContentCollectionItemsCountQuery } from '#content/collections/operations.js'
import { COLLECTION_PAGE_MAX } from '#content/collections/page-reader.js'

import { collectionFields } from './collection-fields.js'
import { type CollectionRow, toCollectionRow } from './collection-row.js'
import { CollectionGridItemsQuery } from './operations.js'
import { useCollectionCounts } from './use-collection-counts.js'

const PAGE_SIZE = 50

const byManualOrder = (a: CollectionRow, b: CollectionRow) =>
  byOrderIndexAsc(
    { orderIndex: a.orderIndex ?? '' },
    { orderIndex: b.orderIndex ?? '' },
  )

/** The backend order a grid sorting state asks for; no sorting means the manual order, or newest first. */
function collectionOrder(collection: CollectionSchema, sorting: SortingState) {
  const [column] = sorting
  if (column) return { sort: column.id, desc: column.desc }
  return collection.sortable
    ? { sort: '$order', desc: false }
    : { sort: '$createdAt', desc: true }
}

/** How many of a collection's draft items match the search, for the grid footer. */
function useCollectionCount(collection: string, search: string | null) {
  const counts = useCollectionCounts()
  const { data } = useQuery(ContentCollectionItemsCountQuery, {
    variables: { collection, published: false, search },
    skip: search === null,
    fetchPolicy: 'cache-and-network',
  })
  return search === null
    ? (counts.get(collection) ?? null)
    : (data?.collectionItemsCount ?? null)
}

export interface ItemsMode {
  /** The parent field while the collection shows as a tree: every item loads, without the references the tree shows as nesting. */
  tree?: string | null
  /** Holds the read, e.g. until the item count tells whether a tree collection shows as a tree. */
  skip?: boolean
}

/** A collection's draft items in the requested order, page by page, or as a tree every item in large pages. */
export function useCollectionItems(
  collection: CollectionSchema,
  sorting: SortingState,
  search: string,
  { tree = null, skip = false }: ItemsMode = {},
) {
  const term = search.trim() || null
  const variables = useMemo(
    () => ({
      collection: collection.name,
      withReferences: collectionFields(collection).some(
        (field) =>
          (field.kind === 'item' || field.kind === 'link') &&
          field.key !== tree,
      ),
      ...collectionOrder(collection, sorting),
      search: term,
      first: tree ? COLLECTION_PAGE_MAX : PAGE_SIZE,
    }),
    [collection, sorting, term, tree],
  )
  const { data, previousData, loading, fetchMore } = useQuery(
    CollectionGridItemsQuery,
    { variables, fetchPolicy: 'cache-and-network', skip },
  )
  const totalCount = useCollectionCount(collection.name, term)
  const rows = (data ?? previousData)?.collectionItemsList
  const listed = useMemo(
    () =>
      (rows ?? [])
        .filter((row) => row !== null)
        .map((row) => toCollectionRow(row)),
    [rows],
  )
  const manualOrder = variables.sort === '$order' && !variables.desc
  const items = useMemo(
    () => (manualOrder ? listed.toSorted(byManualOrder) : listed),
    [manualOrder, listed],
  )

  const last = listed.at(-1)
  const connection = useMemo(
    () => ({
      pageInfo: {
        hasNextPage: totalCount !== null && listed.length < totalCount,
        endCursor: last?.rowId ?? null,
      },
    }),
    [totalCount, listed.length, last],
  )
  const pagination = useFetchMorePagination(connection, fetchMore, variables)
  const { hasNextPage, loadingMore, loadMore } = pagination
  const fullPages = listed.length % COLLECTION_PAGE_MAX === 0
  useEffect(() => {
    if (tree && hasNextPage && fullPages && !loadingMore) loadMore()
  }, [tree, hasNextPage, fullPages, loadingMore, loadMore])

  return {
    items,
    totalCount,
    loading: (loading || skip) && !rows,
    loadingMore: pagination.loadingMore,
    hasNextPage: pagination.hasNextPage,
    loadMore: pagination.loadMore,
  }
}
