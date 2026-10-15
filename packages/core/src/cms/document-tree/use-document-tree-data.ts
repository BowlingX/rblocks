import { useMemo } from 'react'

import type { WatchQueryFetchPolicy } from '@apollo/client'

import { useQuery } from '@apollo/client/react'

import type { FragmentType } from '#gql/fragment-masking.js'
import type { DocumentTreeRowFragment as DocumentTreeRow } from '#gql/graphql.js'

import { ROOT_SUBTREE_VARS } from '#cms/tree-core/root-subtree-vars.js'

import { createDocumentTreeDataSource } from './data-source.js'
import { DocumentTreeRowFragment, FetchSubtreeQuery } from './operations.js'

export type TreeNodes = DocumentTreeRow[]
export type DocumentTreeRowRef = FragmentType<typeof DocumentTreeRowFragment>

export function unmaskRows(
  refs: ReadonlyArray<DocumentTreeRowRef | null | undefined>,
) {
  return refs.filter((r): r is DocumentTreeRowRef => r != null) as TreeNodes
}

export function useDocumentTreeData(
  fetchPolicy?: WatchQueryFetchPolicy,
  skip = false,
) {
  const { data, loading, error } = useQuery(FetchSubtreeQuery, {
    variables: ROOT_SUBTREE_VARS,
    fetchPolicy,
    skip,
  })

  const allNodes = useMemo<TreeNodes>(
    () => unmaskRows(data?.subtree?.nodes ?? []),
    [data],
  )

  const dataSource = useMemo(() => {
    if (!data?.subtree?.nodes) return null
    return createDocumentTreeDataSource(allNodes)
  }, [data, allNodes])

  return {
    queryVars: ROOT_SUBTREE_VARS,
    loading,
    error,
    allNodes,
    dataSource,
  }
}
