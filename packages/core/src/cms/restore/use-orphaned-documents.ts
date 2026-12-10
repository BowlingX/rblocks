'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { TreeKind } from '#gql/graphql.js'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { useFragment } from '#gql/fragment-masking.js'

import {
  OrphanedDocumentRowFragment,
  OrphanedDocumentsQuery,
} from './operations.js'
import { useCompactNodes } from './use-compact-nodes.js'
import { useFetchMorePagination } from './use-connection-pagination.js'

const PAGE_SIZE = 30

export function useOrphanedDocuments(tree: TreeKind, skip = false) {
  const variables = useMemo(() => ({ first: PAGE_SIZE, trees: [tree] }), [tree])
  const orphansQuery = useQuery(OrphanedDocumentsQuery, {
    variables,
    fetchPolicy: 'cache-and-network',
    skip,
  })
  const { data, loading, fetchMore } = orphansQuery

  const connection = data?.orphanedDocuments
  const nodeRefs = useCompactNodes(connection?.nodes)
  const rows = useFragment(OrphanedDocumentRowFragment, nodeRefs)

  const pagination = useFetchMorePagination(connection, fetchMore, variables)

  const refresh = useQueryRefresh(orphansQuery, connection !== undefined)

  return { rows, loading, refresh, ...pagination }
}

export type OrphanedDocumentRow = ReturnType<
  typeof useOrphanedDocuments
>['rows'][number]
