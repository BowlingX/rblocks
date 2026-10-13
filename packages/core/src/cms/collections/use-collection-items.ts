'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { CollectionSchema } from '#schema/collection.js'
import type { SortingState } from '#ui/data-grid'

import { byOrderIndexAsc } from '#cms/document-variants/variant-order.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import { ContentCollectionItemsCountQuery } from '#content/collections/operations.js'

import { collectionFields } from './collection-fields.js'
import { type CollectionRow, toCollectionRow } from './collection-row.js'
import { CollectionGridItemsQuery } from './operations.js'
import { useCollectionCounts } from './use-collection-counts.js'
import { useListRefresh } from './use-collection-refresh.js'

const PAGE_SIZE = 50

const byManualOrder = (a: CollectionRow, b: CollectionRow) =>
  byOrderIndexAsc(
    { orderIndex: a.orderIndex ?? '' },
    { orderIndex: b.orderIndex ?? '' },
  )

function collectionOrder(
  collection: CollectionSchema,
  sorting: SortingState,
  tree: boolean,
) {
  const [column] = sorting
  if (column) return { sort: column.id, desc: column.desc }
  if (tree) return { sort: '$tree', desc: false }
  return collection.sortable
    ? { sort: '$order', desc: false }
    : { sort: '$createdAt', desc: true }
}

const COUNT_CAP = 10_000

function useCollectionCount(
  collection: string,
  search: string | null,
  loaded: number,
) {
  const counts = useCollectionCounts()
  const cap = Math.max(COUNT_CAP, loaded + PAGE_SIZE)
  const recount = search !== null || cap > COUNT_CAP
  const { data, previousData } = useQuery(ContentCollectionItemsCountQuery, {
    variables: { collection, published: false, search, cap },
    skip: !recount,
    fetchPolicy: 'cache-and-network',
  })
  return recount
    ? ((data ?? previousData)?.collectionItemsCount ?? null)
    : (counts.get(collection) ?? null)
}

/** A collection's draft items in the requested order, page by page; in tree order with the parent field `tree`. */
export function useCollectionItems(
  collection: CollectionSchema,
  sorting: SortingState,
  search: string,
  tree: string | null = null,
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
      ...collectionOrder(collection, sorting, tree !== null),
      search: term,
      first: PAGE_SIZE,
    }),
    [collection, sorting, term, tree],
  )
  const query = useQuery(CollectionGridItemsQuery, {
    variables,
    fetchPolicy: 'cache-and-network',
  })
  const { data, previousData, loading, fetchMore } = query
  const rows = (data ?? previousData)?.collectionItemsList
  const listed = useMemo(
    () =>
      (rows ?? [])
        .filter((row) => row !== null)
        .map((row) => toCollectionRow(row)),
    [rows],
  )
  const totalCount = useCollectionCount(collection.name, term, listed.length)
  const manualOrder = collection.sortable === true && sorting.length === 0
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

  const refresh = useListRefresh(collection.name, query, rows !== undefined)

  return {
    items,
    totalCount,
    loading: loading && !rows,
    refresh,
    loadingMore: pagination.loadingMore,
    hasNextPage: pagination.hasNextPage,
    loadMore: pagination.loadMore,
  }
}
