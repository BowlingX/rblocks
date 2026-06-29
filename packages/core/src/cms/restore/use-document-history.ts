'use client'

import { useCallback } from 'react'

import { useQuery } from '@apollo/client/react'

import { useFragment } from '#gql/fragment-masking.js'

import {
  DocumentPublishHistoryQuery,
  DocumentPublishHistoryRowFragment,
} from './operations.js'
import { useCompactNodes } from './use-compact-nodes.js'
import { useConnectionPagination } from './use-connection-pagination.js'

const PAGE_SIZE = 30

export function useDocumentHistory(documentId: string | null) {
  const { data, loading, fetchMore, refetch } = useQuery(
    DocumentPublishHistoryQuery,
    {
      variables: { documentId: documentId ?? '', first: PAGE_SIZE },
      skip: !documentId,
      fetchPolicy: 'cache-first',
    },
  )

  const connection = data?.document?.documentPublishHistories
  const nodeRefs = useCompactNodes(connection?.nodes)
  const rows = useFragment(DocumentPublishHistoryRowFragment, nodeRefs)

  const fetchMoreAfter = useCallback(
    (after: string) =>
      fetchMore({
        variables: { documentId: documentId ?? '', first: PAGE_SIZE, after },
      }),
    [fetchMore, documentId],
  )
  const pagination = useConnectionPagination(connection, fetchMoreAfter)

  return { rows, loading, refetch, ...pagination }
}

export type DocumentHistoryRow = ReturnType<
  typeof useDocumentHistory
>['rows'][number]
