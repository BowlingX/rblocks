'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { TreeKind } from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'

import {
  OrphanedDocumentRowFragment,
  OrphanedDocumentsQuery,
} from './operations.js'
import { useCompactNodes } from './use-compact-nodes.js'
import { useFetchMorePagination } from './use-connection-pagination.js'

const PAGE_SIZE = 30

export function useOrphanedDocuments(trees: TreeKind[], skip = false) {
  const variables = useMemo(() => ({ first: PAGE_SIZE, trees }), [trees])
  const { data, loading, fetchMore } = useQuery(OrphanedDocumentsQuery, {
    variables,
    fetchPolicy: 'cache-and-network',
    skip,
  })

  const connection = data?.orphanedDocuments
  const nodeRefs = useCompactNodes(connection?.nodes)
  const rows = useFragment(OrphanedDocumentRowFragment, nodeRefs)

  const pagination = useFetchMorePagination(connection, fetchMore, variables)

  return { rows, loading, ...pagination }
}

export type OrphanedDocumentRow = ReturnType<
  typeof useOrphanedDocuments
>['rows'][number]
