'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import { CollectionCountsQuery } from './operations.js'

/** The draft item count of every collection, by name. */
export function useCollectionCounts() {
  const { data } = useQuery(CollectionCountsQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const nodes = data?.collections?.nodes
  return useMemo(
    () =>
      new Map(
        (nodes ?? []).flatMap((node) =>
          node?.itemCount == null ? [] : [[node.name, node.itemCount] as const],
        ),
      ),
    [nodes],
  )
}
