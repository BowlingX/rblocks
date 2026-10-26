import { HttpResponse } from 'msw/http'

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

export const SAMPLE_THUMBHASH = '1QcSHQRnh493V4dIh4eXh1h4kJUI'

/** The folder subtree listing every gallery story needs. */
export function folderSubtreeHandler(
  folders: NonNullable<FetchAssetFolderSubtreeQuery['subtree']>['nodes'] = [],
) {
  return mockFetchAssetFolderSubtreeQueryBlocks(() =>
    HttpResponse.json({
      data: {
        subtree: {
          __typename: 'AssetTreeConnection' as const,
          nodes: folders,
        },
      },
    }),
  )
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
