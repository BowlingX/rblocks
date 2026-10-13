'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { DeletedCollectionItemsQuery as DeletedItemsResult } from '#gql/graphql.js'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'

import { type CollectionRow, toCollectionRow } from './collection-row.js'
import { DeletedCollectionItemsQuery } from './operations.js'
import { useListRefresh } from './use-collection-refresh.js'

const PAGE_SIZE = 50

type DeletedNode = NonNullable<
  NonNullable<DeletedItemsResult['deletedCollectionItems']>['nodes'][number]
>

export interface DeletedRow extends CollectionRow {
  deletedAt: string
  deletedByUser: DeletedNode['deletedByUser']
}

/** A collection's deleted items, most recently deleted first, page by page. */
export function useDeletedItems(collection: string) {
  const variables = useMemo(
    () => ({ collection, first: PAGE_SIZE }),
    [collection],
  )
  const query = useQuery(DeletedCollectionItemsQuery, {
    variables,
    fetchPolicy: 'cache-and-network',
  })
  const { data, previousData, loading, fetchMore } = query
  const connection = (data ?? previousData)?.deletedCollectionItems
  const pagination = useFetchMorePagination(connection, fetchMore, variables)
  const nodes = useCompactNodes(connection?.nodes)
  const rows = useMemo(
    () =>
      nodes.map((node): DeletedRow => ({
        ...toCollectionRow(node),
        deletedAt: String(node.deletedAt),
        deletedByUser: node.deletedByUser ?? null,
      })),
    [nodes],
  )
  const refresh = useListRefresh(collection, query, connection !== undefined)
  return {
    rows,
    loading: loading && !connection,
    refresh,
    ...pagination,
  }
}
