'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { useFragment } from '#gql/fragment-masking.js'

import {
  DocumentPublishHistoryQuery,
  DocumentPublishHistoryRowFragment,
} from './operations.js'
import { useCompactNodes } from './use-compact-nodes.js'
import { useFetchMorePagination } from './use-connection-pagination.js'

const PAGE_SIZE = 30

export function useDocumentHistory(documentId: string | null) {
  const variables = useMemo(
    () => ({ documentId: documentId ?? '', first: PAGE_SIZE }),
    [documentId],
  )
  const historyQuery = useQuery(DocumentPublishHistoryQuery, {
    variables,
    skip: !documentId,
    fetchPolicy: 'cache-first',
  })
  const { data, loading, fetchMore, refetch } = historyQuery

  const connection = data?.document?.documentPublishHistories
  const nodeRefs = useCompactNodes(connection?.nodes)
  const rows = useFragment(DocumentPublishHistoryRowFragment, nodeRefs)

  const pagination = useFetchMorePagination(connection, fetchMore, variables)

  const refresh = useQueryRefresh(historyQuery, connection !== undefined)

  return { rows, loading, refetch, refresh, ...pagination }
}

export type DocumentHistoryRow = ReturnType<
  typeof useDocumentHistory
>['rows'][number]
