'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'

import { groupUsages } from './group-usages.js'
import { NodeUsagesQuery, UsageReferenceFragment } from './operations.js'

const PAGE_SIZE = 50

/** References to the tree node and its subtree, with `danglingOnly` just those a delete would break; skipped while `nodeId` is null. */
export function useNodeUsages(nodeId: string | null, danglingOnly: boolean) {
  const variables = useMemo(
    () => ({ nodeId: nodeId ?? '', danglingOnly, first: PAGE_SIZE }),
    [nodeId, danglingOnly],
  )
  const { data, loading, error, fetchMore } = useQuery(NodeUsagesQuery, {
    variables,
    skip: !nodeId,
    fetchPolicy: 'network-only',
  })

  const connection = data?.treeNodeUsages
  const refs = useFragment(
    UsageReferenceFragment,
    useCompactNodes(connection?.nodes),
  )
  const rows = useMemo(() => groupUsages(refs), [refs])
  const pagination = useFetchMorePagination(connection, fetchMore, variables)

  return {
    rows,
    loadedCount: refs.length,
    loading: loading && !connection,
    error,
    ...pagination,
  }
}

export type NodeUsages = ReturnType<typeof useNodeUsages>
