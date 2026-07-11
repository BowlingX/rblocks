import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client'
import { HttpResponse, graphql } from 'msw'

import type { FetchAssetFolderSubtreeQuery } from '#cms/static/__mocks__/msw.js'

import { mockFetchAssetFolderSubtreeQueryBlocks } from '#cms/static/__mocks__/msw.js'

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
