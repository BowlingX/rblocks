'use client'

import { useCallback, useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { AssetGalleryNodesQuery as AssetGalleryNodesResult } from '#gql/graphql.js'

import { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'

import {
  type AssetGalleryViewState,
  buildGalleryVariables,
} from './gallery-state.js'
import {
  AssetGalleryItemFragment,
  AssetGalleryNodesQuery,
} from './operations.js'

type GalleryNode = NonNullable<
  NonNullable<AssetGalleryNodesResult['assetGalleryNodes']>['nodes'][number]
>

type AssetNodeRef = Extract<GalleryNode, { __typename?: 'AssetNode' }>

export function useAssetGalleryItems(state: AssetGalleryViewState) {
  const variables = useMemo(() => buildGalleryVariables(state), [state])
  const { data, loading, fetchMore, refetch } = useQuery(
    AssetGalleryNodesQuery,
    { variables, fetchPolicy: 'cache-and-network' },
  )

  const connection = data?.assetGalleryNodes
  const nodes = connection?.nodes
  const nodeRefs = useMemo(
    () =>
      (nodes ?? []).filter(
        (node): node is AssetNodeRef => node?.__typename === 'AssetNode',
      ),
    [nodes],
  )
  const items = useFragment(AssetGalleryItemFragment, nodeRefs)

  const fetchMoreAfter = useCallback(
    (after: string) => fetchMore({ variables: { ...variables, after } }),
    [fetchMore, variables],
  )
  const pagination = useConnectionPagination(connection, fetchMoreAfter)

  return {
    items,
    loading,
    refetch,
    ...pagination,
    totalCount: connection?.totalCount ?? null,
  }
}
