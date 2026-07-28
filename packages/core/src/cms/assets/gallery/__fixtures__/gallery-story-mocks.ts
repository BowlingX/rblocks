import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client'
import { HttpResponse, graphql } from 'msw'

import type {
  AssetFolderNodesQuery,
  FetchAssetFolderSubtreeQuery,
} from '#cms/static/__mocks__/msw.js'

import {
  mockAssetFolderNodesQueryBlocks,
  mockAssetSearchNodesQueryBlocks,
  mockFetchAssetFolderSubtreeQueryBlocks,
} from '#cms/static/__mocks__/msw.js'

type GalleryNodes = NonNullable<
  AssetFolderNodesQuery['assetFolderNodes']
>['nodes']

/**
 * Story-fixture Apollo client wired against the msw-mocked `/api/graphql`
 * endpoint with the asset gallery's possible types and key fields.
 */
export function createGalleryStoryClient() {
  return new ApolloClient({
    link: new HttpLink({ uri: '/api/graphql' }),
    cache: new InMemoryCache({
      possibleTypes: {
        Asset: ['ImageAsset', 'VideoAsset', 'FileAsset'],
        AssetTree: ['AssetFolder', 'AssetNode'],
      },
      typePolicies: {
        ImageAsset: { keyFields: ['rowId'] },
        VideoAsset: { keyFields: ['rowId'] },
        FileAsset: { keyFields: ['rowId'] },
        AssetFolder: { keyFields: ['rowId'] },
        AssetNode: { keyFields: ['rowId'] },
      },
    }),
  })
}

/**
 * The msw handlers every gallery story needs: a no-op `AssetTreeChanged`
 * subscription response plus the folder subtree listing.
 */
export function baseGalleryStoryHandlers(
  folders: NonNullable<
    FetchAssetFolderSubtreeQuery['assetFolderSubtree']
  >['nodes'] = [],
) {
  const blocksLink = graphql.link('/api/graphql')
  return [
    blocksLink.operation(({ operationName }) =>
      operationName === 'AssetTreeChanged'
        ? HttpResponse.json({ data: { assetTreeChanged: null } })
        : undefined,
    ),
    mockFetchAssetFolderSubtreeQueryBlocks(() =>
      HttpResponse.json({
        data: {
          assetFolderSubtree: {
            __typename: 'AssetTreeConnection' as const,
            nodes: folders,
          },
        },
      }),
    ),
  ]
}

function galleryConnection(nodes: GalleryNodes) {
  return {
    __typename: 'AssetTreeConnection' as const,
    nodes,
    pageInfo: {
      __typename: 'PageInfo' as const,
      hasNextPage: false,
      endCursor: null,
    },
    totalCount: nodes.length,
  }
}

/**
 * The browse and search handlers as a pair — the gallery runs whichever the
 * current state calls for, so a story needs both registered.
 */
export function galleryNodeHandlers(resolve: {
  folder: (variables: { folderId?: string | null }) => GalleryNodes
  search: (variables: { search?: string | null }) => GalleryNodes
}) {
  return [
    mockAssetFolderNodesQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          assetFolderNodes: galleryConnection(resolve.folder(variables)),
        },
      }),
    ),
    mockAssetSearchNodesQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          assetSearchNodes: galleryConnection(resolve.search(variables)),
        },
      }),
    ),
  ]
}
