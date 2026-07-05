import { useMemo } from 'react'

import type { WatchQueryFetchPolicy } from '@apollo/client'

import { useQuery } from '@apollo/client/react'

import type { FragmentType } from '#gql/fragment-masking.js'
import type { DocumentTreeRowFragment as DocumentTreeRow } from '#gql/graphql.js'

import { createDocumentTreeDataSource } from './data-source.js'
import { DocumentTreeRowFragment, FetchSubtreeQuery } from './operations.js'

export type TreeNodes = DocumentTreeRow[]
export type DocumentTreeRowRef = FragmentType<typeof DocumentTreeRowFragment>

export function unmaskRows(
  refs: ReadonlyArray<DocumentTreeRowRef | null | undefined>,
): TreeNodes {
  return refs.filter((r): r is DocumentTreeRowRef => r != null) as TreeNodes
}

export function useDocumentTreeData(
  rootId?: string,
  fetchPolicy?: WatchQueryFetchPolicy,
  skip = false,
) {
  const queryVars = useMemo(() => ({ rootId: rootId ?? null }), [rootId])

  const { data, loading, error, subscribeToMore } = useQuery(
    FetchSubtreeQuery,
    {
      variables: queryVars,
      fetchPolicy,
      skip,
    },
  )

  const allNodes = useMemo<TreeNodes>(
    () => unmaskRows(data?.fetchSubtree?.nodes ?? []),
    [data],
  )

  const dataSource = useMemo(() => {
    if (!data?.fetchSubtree?.nodes) return null
    return createDocumentTreeDataSource(allNodes)
  }, [data, allNodes])

  return { queryVars, loading, error, subscribeToMore, allNodes, dataSource }
}
