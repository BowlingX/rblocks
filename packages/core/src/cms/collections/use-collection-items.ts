'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { CollectionSchema } from '#schema/collection.js'
import type { SortingState } from '#ui/data-grid'

import { byOrderIndexAsc } from '#cms/document-variants/variant-order.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import {
  ContentCollectionItemsCountQuery,
  ContentCollectionItemsQuery,
} from '#content/collections/operations.js'

import { type CollectionRow, toCollectionRow } from './collection-row.js'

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

/** Live counts of a collection's draft items, shared by the collection list and the grid footer. */
export function useCollectionCount(collection: string, search: string | null) {
  const { data } = useQuery(ContentCollectionItemsCountQuery, {
    variables: { collection, published: false, search },
  })
  return data?.collectionItemsCount ?? null
}

/** A collection's draft items in the requested order, page by page. */
export function useCollectionItems(
  collection: CollectionSchema,
  sorting: SortingState,
  search: string,
) {
  const term = search.trim() || null
  const variables = useMemo(
    () => ({
      collection: collection.name,
      published: false,
      ...collectionOrder(collection, sorting),
      search: term,
      first: PAGE_SIZE,
    }),
    [collection, sorting, term],
  )
  const { data, previousData, loading, fetchMore } = useQuery(
    ContentCollectionItemsQuery,
    { variables },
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

  return {
    items,
    totalCount,
    loading: loading && !rows,
    loadingMore: pagination.loadingMore,
    hasNextPage: pagination.hasNextPage,
    loadMore: pagination.loadMore,
  }
}
