'use client'

import { useCallback, useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type {
  AssetFolderNodesQuery as AssetFolderNodesResult,
  AssetSearchNodesQuery as AssetSearchNodesResult,
} from '#gql/graphql.js'

import { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'

import type { ActiveGalleryQuery } from './gallery-state.js'

import {
  type AssetGalleryViewState,
  buildFolderVariables,
  buildSearchVariables,
  isSearchActive,
} from './gallery-state.js'
import {
  AssetFolderNodesQuery,
  AssetGalleryItemFragment,
  AssetSearchNodesQuery,
} from './operations.js'

type Connection = NonNullable<
  | AssetFolderNodesResult['assetFolderNodes']
  | AssetSearchNodesResult['assetSearchNodes']
>

type GalleryNode = NonNullable<Connection['nodes'][number]>

type AssetNodeRef = Extract<GalleryNode, { __typename?: 'AssetNode' }>

/**
 * Browsing and searching are separate server functions — one inlines so the page
 * limit reaches the tree index, the other stays opaque so it keeps using the
 * search index — so this runs whichever the current state calls for and skips
 * the other.
 */
export function useAssetGalleryItems(state: AssetGalleryViewState) {
  const searching = isSearchActive(state)

  const folderVariables = useMemo(() => buildFolderVariables(state), [state])
  const searchVariables = useMemo(() => buildSearchVariables(state), [state])

  // Derived from the variables actually passed to useQuery, so the descriptor a
  // mutation refetches is the one backing the grid rather than an equal-looking
  // rebuild — Apollo matches refetchQueries on variables, not identity.
  const activeQuery = useMemo<ActiveGalleryQuery>(
    () =>
      searching
        ? { query: AssetSearchNodesQuery, variables: searchVariables }
        : { query: AssetFolderNodesQuery, variables: folderVariables },
    [searching, searchVariables, folderVariables],
  )

  const folder = useQuery(AssetFolderNodesQuery, {
    variables: folderVariables,
    skip: searching,
    fetchPolicy: 'cache-and-network',
  })
  const search = useQuery(AssetSearchNodesQuery, {
    variables: searchVariables,
    skip: !searching,
    fetchPolicy: 'cache-and-network',
  })

  const active = searching ? search : folder
  const connection: Connection | null | undefined = searching
    ? search.data?.assetSearchNodes
    : folder.data?.assetFolderNodes

  const nodes = connection?.nodes
  const nodeRefs = useMemo(
    () =>
      (nodes ?? []).filter(
        (node): node is AssetNodeRef => node?.__typename === 'AssetNode',
      ),
    [nodes],
  )
  const items = useFragment(AssetGalleryItemFragment, nodeRefs)

  const { fetchMore, refetch } = active
  const fetchMoreAfter = useCallback(
    (after: string) =>
      fetchMore({ variables: { ...activeQuery.variables, after } }),
    [fetchMore, activeQuery],
  )
  const pagination = useConnectionPagination(connection, fetchMoreAfter)

  return {
    items,
    loading: active.loading,
    refetch,
    activeQuery,
    ...pagination,
    totalCount: connection?.totalCount ?? null,
  }
}
