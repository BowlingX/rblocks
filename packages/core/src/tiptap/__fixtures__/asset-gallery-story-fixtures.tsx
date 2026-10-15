import type { ComponentType } from 'react'

import { ApolloProvider } from '@apollo/client/react'

import type { AssetFolderNodesQuery } from '#cms/static/__mocks__/msw.js'

import {
  baseGalleryStoryHandlers,
  createGalleryStoryClient,
  galleryNodeHandlers,
} from '#cms/assets/gallery/__fixtures__/gallery-story-mocks.js'
import { Toast, Toaster } from '#ui/toast'

type GalleryNodes = NonNullable<
  AssetFolderNodesQuery['assetFolderNodes']
>['nodes']

const THUMB_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFklEQVR4nGP8z8Dwn4EIwESMolGFtFEIAJmMAxE0FO7GAAAAAElFTkSuQmCC'

const galleryNodes = [
  {
    __typename: 'AssetNode' as const,
    rowId: 'node-sunset',
    parentId: null,
    slug: 'sunset.jpg',
    name: 'Sunset',
    orderIndex: 'a0',
    asset: {
      __typename: 'ImageAsset' as const,
      rowId: 'asset-sunset',
      state: 'ready' as const,
      classificationStatus: 'completed' as const,
      revision: 1,
      category: 'image' as const,
      contentType: 'image/jpeg',
      originalFilename: 'sunset.jpg',
      sizeBytes: '1048576',
      altText: null,
      tags: [],
      customMetadata: {},
      caption: null,
      watermark: false,
      watermarkPosition: null,
      exif: null,
      createdAt: '2026-06-01T10:00:00Z',
      updatedAt: '2026-06-01T10:05:00Z',
      thumbnailUrl: THUMB_DATA_URL,
      previewUrl: THUMB_DATA_URL,
      downloadUrl: '/downloads/sunset.jpg',
      width: 1600,
      height: 1200,
      thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI',
    },
  },
] as GalleryNodes

/** msw handlers serving a single-image gallery ("Sunset" / asset-sunset). */
export const galleryStoryHandlers = [
  ...baseGalleryStoryHandlers(),
  ...galleryNodeHandlers({
    folder: () => galleryNodes,
    search: () => galleryNodes,
  }),
]

const galleryStoryClient = createGalleryStoryClient()

/** Story decorator wiring the Apollo client and toast providers the gallery dialog needs. */
export function withGalleryProviders(Story: ComponentType) {
  return (
    <ApolloProvider client={galleryStoryClient}>
      <Toast.Provider>
        <Story />
        <Toaster />
      </Toast.Provider>
    </ApolloProvider>
  )
}
