'use client'

import { useCallback } from 'react'

import { useQuery } from '@apollo/client/react'

import { useFragment } from '#gql/fragment-masking.js'

import {
  OrphanedDocumentRowFragment,
  OrphanedDocumentsQuery,
} from './operations.js'
import { useCompactNodes } from './use-compact-nodes.js'
import { useConnectionPagination } from './use-connection-pagination.js'

const PAGE_SIZE = 30

export function useOrphanedDocuments(skip = false) {
  const { data, loading, fetchMore } = useQuery(OrphanedDocumentsQuery, {
    variables: { first: PAGE_SIZE },
    fetchPolicy: 'cache-and-network',
    skip,
  })

  const connection = data?.orphanedDocuments
  const nodeRefs = useCompactNodes(connection?.nodes)
  const rows = useFragment(OrphanedDocumentRowFragment, nodeRefs)

  const fetchMoreAfter = useCallback(
    (after: string) => fetchMore({ variables: { first: PAGE_SIZE, after } }),
    [fetchMore],
  )
  const pagination = useConnectionPagination(connection, fetchMoreAfter)

  return { rows, loading, ...pagination }
}

export type OrphanedDocumentRow = ReturnType<
  typeof useOrphanedDocuments
>['rows'][number]
