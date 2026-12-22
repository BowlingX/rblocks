'use client'

import { type ReactNode, useEffect, useState } from 'react'

import type { MockLink } from '@apollo/client/testing'
import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { AssetRecords } from '@rblocks/core/internal/cms/assets/asset-records.js'

import { MockedProvider } from '@apollo/client/testing/react'
import { createCmsCache } from '@rblocks/core/cms/apollo'
import {
  AssetTreeChangedSubscription,
  FetchAssetFolderSubtreeQuery,
} from '@rblocks/core/cms/asset-tree'
import { assetProxyUrl } from '@rblocks/core/cms/assets'
import {
  AssetFolderNodesQuery,
  AssetSearchNodesQuery,
} from '@rblocks/core/cms/assets/gallery'
import {
  AssetUploadConfigQuery,
  assetUploadConfigFixture,
} from '@rblocks/core/cms/assets/upload'
import {
  FetchDocumentTreeNodeQuery,
  FetchSubtreeQuery,
} from '@rblocks/core/cms/document-tree'
import { FetchDocumentVariantsQuery } from '@rblocks/core/cms/document-variants'
import {
  AssetRecordsContext,
  NO_ASSET_RECORDS,
} from '@rblocks/core/internal/cms/assets/asset-records-context.js'
import {
  assetSize,
  assetThumbhash,
} from '@rblocks/core/internal/cms/assets/gallery/asset-media.js'
import {
  AssetChangedSubscription,
  AssetPendingReplacementQuery,
} from '@rblocks/core/internal/cms/assets/upload/operations.js'
import { ItemReferenceOptionsQuery } from '@rblocks/core/internal/cms/collections/operations.js'
import { FetchPreviewSnapshotQuery } from '@rblocks/core/internal/cms/preview/operations.js'
import { AssetWatermarkConfigQuery } from '@rblocks/core/internal/fields/asset/operations.js'
import {
  AssetPreviewsQuery,
  ResolveLinkTargetsQuery,
  SymbolDocumentQuery,
} from '@rblocks/mcp/web'

import { DEMO_DOCUMENT_ID, DEMO_TREE_ID } from '../demo/demo-ids'
import {
  DEMO_IMAGES,
  DEMO_THUMBHASH,
  DEMO_VIDEO,
  DEMO_WATERMARK_CONFIG,
  type DemoFile,
  type DemoImage,
  type DemoVideo,
  MARKETING_FOLDER_ID,
  demoImageDataUrl,
} from './demo-assets'
import {
  EVENT_FILE,
  EVENT_FOLDER_ID,
  EVENT_IMAGES,
  EVENT_VIDEO,
} from './event-assets'
import { type DataOf, mockOperation } from './mock-operation'
import { snapshotFromDoc } from './preview-snapshot'

type DocumentTreeRows = NonNullable<
  DataOf<typeof FetchSubtreeQuery>['subtree']
>['nodes']
type DocumentTreeRow = DocumentTreeRows[number]

let documentIdCounter = 0

function pageRow(
  slugPath: string,
  name: string,
  orderIndex: string,
  parentId: string | null = null,
): DocumentTreeRow {
  const slug = slugPath.split('/').at(-1) ?? slugPath
  documentIdCounter += 1
  return {
    __typename: 'PageNode',
    rowId: `row-${slug}`,
    parentId,
    slug,
    orderIndex,
    sortPath: parentId ? `a1.${orderIndex}` : orderIndex,
    name,
    nodeType: 'document',
    icon: null,
    slugPath,
    type: null,
    documentId: `20000000-0000-4000-8000-00000000000${documentIdCounter}`,
  }
}

const documentTreeRows: DocumentTreeRows = [
  pageRow('home', 'Home', 'a0'),
  {
    __typename: 'DocumentFolder',
    rowId: 'row-products',
    parentId: null,
    slug: null,
    orderIndex: 'a1',
    sortPath: 'a1',
    name: 'Products',
    nodeType: 'folder',
    icon: null,
  },
  pageRow('products/widgets', 'Widgets', 'a0', 'row-products'),
  pageRow('products/gadgets', 'Gadgets', 'a1', 'row-products'),
  pageRow('about', 'About', 'a2'),
]

type GalleryConnection = NonNullable<
  DataOf<typeof AssetFolderNodesQuery>['assetFolderNodes']
>
type GalleryNode = Extract<
  NonNullable<GalleryConnection['nodes'][number]>,
  { __typename?: 'AssetNode' }
>

function nodeShell(
  file: DemoFile,
  parentId: string | null,
): Omit<GalleryNode, 'asset'> {
  return {
    __typename: 'AssetNode',
    rowId: `node-${file.id}`,
    parentId,
    slug: file.filename,
    name: file.name,
    orderIndex: 'a0',
  }
}

const baseAsset = {
  state: 'ready',
  classificationStatus: 'completed',
  revision: 1,
  altText: null,
  tags: [] as string[],
  customMetadata: {},
  caption: null,
  watermark: false,
  watermarkPosition: null,
  exif: null,
  createdAt: '2026-12-14T10:00:00Z',
  updatedAt: '2026-12-14T10:00:00Z',
} as const

function fileAsset({ id, filename, sizeBytes }: DemoFile) {
  return {
    ...baseAsset,
    rowId: id,
    originalFilename: filename,
    sizeBytes,
    downloadUrl: assetProxyUrl(id),
    thumbnailUrl: null,
    previewUrl: null,
  }
}

function imageAssetNode(
  image: DemoImage,
  parentId: string | null = null,
): GalleryNode {
  const url = demoImageDataUrl(image)
  return {
    ...nodeShell(image, parentId),
    asset: {
      ...fileAsset(image),
      watermark: image.watermark,
      watermarkPosition: image.watermarkPosition,
      __typename: 'ImageAsset',
      category: 'image',
      contentType: 'image/jpeg',
      thumbnailUrl: url,
      previewUrl: url,
      width: image.width,
      height: image.height,
      thumbhash: DEMO_THUMBHASH,
    },
  }
}

function videoAssetNode(
  video: DemoVideo,
  parentId: string | null = null,
): GalleryNode {
  return {
    ...nodeShell(video, parentId),
    asset: {
      ...fileAsset(video),
      __typename: 'VideoAsset',
      category: 'video',
      contentType: 'video/mp4',
      width: video.width,
      height: video.height,
      durationSeconds: video.durationSeconds,
    },
  }
}

function pdfAssetNode(file: DemoFile, parentId: string): GalleryNode {
  return {
    ...nodeShell(file, parentId),
    asset: {
      ...fileAsset(file),
      __typename: 'FileAsset',
      category: 'other',
      contentType: 'application/pdf',
    },
  }
}

const rootNodes: GalleryNode[] = [
  ...DEMO_IMAGES.slice(0, 3).map((image) => imageAssetNode(image)),
  videoAssetNode(DEMO_VIDEO),
]

const assetFolders = [
  {
    id: MARKETING_FOLDER_ID,
    name: 'Marketing',
    slug: 'marketing',
    nodes: DEMO_IMAGES.slice(3).map((image) =>
      imageAssetNode(image, MARKETING_FOLDER_ID),
    ),
  },
  {
    id: EVENT_FOLDER_ID,
    name: 'Berlin, 22 December',
    slug: 'berlin',
    nodes: [
      videoAssetNode(EVENT_VIDEO, EVENT_FOLDER_ID),
      pdfAssetNode(EVENT_FILE, EVENT_FOLDER_ID),
      ...EVENT_IMAGES.map((image) => imageAssetNode(image, EVENT_FOLDER_ID)),
    ],
  },
]

const assetFolderRows = assetFolders.map(({ id, name, slug }, index) => ({
  __typename: 'AssetFolder' as const,
  rowId: id,
  parentId: null,
  slug,
  slugPath: slug,
  orderIndex: `a${index}`,
  sortPath: `a${index}`,
  name,
  nodeType: 'folder' as const,
}))

const allNodes = [...rootNodes, ...assetFolders.flatMap(({ nodes }) => nodes)]

function byCategory(nodes: GalleryNode[], category: unknown) {
  if (!Array.isArray(category) || category.length === 0) return nodes
  const categories = new Set(category)
  return nodes.filter((node) => categories.has(node.asset?.category))
}

function bySearch(nodes: GalleryNode[], search: unknown) {
  if (typeof search !== 'string' || search.trim() === '') return nodes
  const term = search.trim().toLowerCase()
  return nodes.filter(
    (node) =>
      node.name.toLowerCase().includes(term) ||
      node.slug?.toLowerCase().includes(term),
  )
}

function connection(nodes: GalleryNode[]): GalleryConnection {
  return {
    __typename: 'AssetTreeConnection',
    nodes,
    pageInfo: {
      __typename: 'PageInfo',
      hasNextPage: false,
      endCursor: null,
    },
    totalCount: nodes.length,
  }
}

function idsOf(ids: unknown) {
  return new Set(
    (Array.isArray(ids) ? ids : [ids]).filter(
      (id): id is string => typeof id === 'string',
    ),
  )
}

type Typed<T> = T extends { __typename?: infer TName }
  ? T & { __typename: NonNullable<TName> }
  : never

function isTyped<T extends { __typename?: string }>(
  value: T,
): value is Typed<T> {
  return value.__typename !== undefined
}

let itemIdCounter = 0

function demoItem(draftTitle: string) {
  itemIdCounter += 1
  return {
    __typename: 'CollectionItem' as const,
    rowId: `30000000-0000-7000-8000-${String(itemIdCounter).padStart(12, '0')}`,
    status: 'published' as const,
    draftTitle,
  }
}

const demoItems = new Map([
  ['categories', ['News', 'Guides', 'Travel'].map((title) => demoItem(title))],
  [
    'posts',
    [
      'Island hopping in May',
      'A week on Naxos',
      'Where to eat in Chania',
      'Sailing the Cyclades',
    ].map((title) => demoItem(title)),
  ],
])

const mocks = [
  mockOperation(ItemReferenceOptionsQuery, ({ collection, search }) => ({
    collectionItemsList: (demoItems.get(collection) ?? []).filter((item) =>
      item.draftTitle
        .toLowerCase()
        .includes(search?.trim().toLowerCase() ?? ''),
    ),
  })),
  mockOperation(AssetPreviewsQuery, ({ ids }) => {
    const requested = idsOf(ids)
    return {
      assetPreviews: allNodes
        .flatMap((node) => (node.asset ? [node.asset] : []))
        .filter((asset) => requested.has(asset.rowId))
        .filter((asset) => isTyped(asset)),
    }
  }),
  mockOperation(ResolveLinkTargetsQuery, ({ ids }) => ({
    documentLinkTargets: {
      nodes: idsOf(ids).has(DEMO_TREE_ID)
        ? [
            {
              __typename: 'PageNode' as const,
              rowId: DEMO_TREE_ID,
              documentId: DEMO_DOCUMENT_ID,
              slugPath: 'demo',
            },
          ]
        : [],
    },
  })),
  mockOperation(SymbolDocumentQuery, () => ({ symbolTrees: { nodes: [] } })),
  mockOperation(FetchSubtreeQuery, () => ({
    subtree: {
      __typename: 'DocumentTreeConnection' as const,
      nodes: documentTreeRows,
    },
  })),
  mockOperation(FetchAssetFolderSubtreeQuery, () => ({
    subtree: {
      __typename: 'AssetTreeConnection' as const,
      nodes: assetFolderRows,
    },
  })),
  mockOperation(AssetFolderNodesQuery, (variables) => ({
    assetFolderNodes: connection(
      byCategory(
        assetFolders.find(({ id }) => id === variables.folderId)?.nodes ??
          rootNodes,
        variables.category,
      ),
    ),
  })),
  mockOperation(AssetSearchNodesQuery, (variables) => ({
    assetSearchNodes: connection(
      byCategory(bySearch(allNodes, variables.search), variables.category),
    ),
  })),
  mockOperation(AssetUploadConfigQuery, () => ({
    assetUploadConfig: assetUploadConfigFixture,
  })),
  mockOperation(AssetWatermarkConfigQuery, () => ({
    assetWatermarkConfig: {
      __typename: 'AssetWatermarkConfig' as const,
      ...DEMO_WATERMARK_CONFIG,
      positions: [...DEMO_WATERMARK_CONFIG.positions],
    },
  })),
  mockOperation(AssetTreeChangedSubscription, () => ({
    assetTreeChanged: null,
  })),
  mockOperation(AssetChangedSubscription, () => ({ assetChanged: null })),
  mockOperation(AssetPendingReplacementQuery, () => ({
    assets: { __typename: 'AssetConnection' as const, nodes: [] },
  })),
]

function previewMocks(doc: PageDocument<SchemaRegistry>) {
  return [
    mockOperation(FetchDocumentTreeNodeQuery, () => ({
      documentTrees: {
        __typename: 'DocumentTreeConnection' as const,
        nodes: [
          {
            __typename: 'PageNode' as const,
            rowId: DEMO_TREE_ID,
            parentId: null,
            slug: 'demo',
            slugPath: 'demo',
            orderIndex: 'a0',
            sortPath: 'a0',
            name: 'rblocks demo',
            nodeType: 'document' as const,
            icon: null,
            type: null,
            documentId: DEMO_DOCUMENT_ID,
            defaultVariant: {
              __typename: 'DocumentVariant' as const,
              rowId: DEMO_DOCUMENT_ID,
            },
          },
        ],
      },
    })),
    mockOperation(FetchDocumentVariantsQuery, () => ({
      documentVariants: {
        __typename: 'DocumentVariantConnection' as const,
        nodes: [
          {
            __typename: 'DocumentVariant' as const,
            rowId: DEMO_DOCUMENT_ID,
            documentId: DEMO_DOCUMENT_ID,
            displayName: 'Default',
            startAt: null,
            endAt: null,
            orderIndex: 'a0',
            status: 'draft' as const,
          },
        ],
      },
    })),
    mockOperation(FetchPreviewSnapshotQuery, () => ({
      document: {
        __typename: 'Document' as const,
        rowId: DEMO_DOCUMENT_ID,
        resolvedDocument: snapshotFromDoc(doc),
      },
    })),
  ]
}

function useAssetWorker(enabled: boolean, scope?: string) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const markReady = () => {
      if (!cancelled) setReady(true)
    }
    if (typeof window !== 'undefined') {
      import('./asset-worker')
        .then(({ startAssetWorker }) => startAssetWorker(scope))
        .then(markReady, markReady)
    }
    return () => {
      cancelled = true
    }
  }, [enabled, scope])
  return ready || !enabled
}

type DemoRecord = NonNullable<ReturnType<AssetRecords['read']>>

function demoRecord(asset: NonNullable<GalleryNode['asset']>): DemoRecord {
  const { width, height } = assetSize(asset) ?? { width: null, height: null }
  return {
    mimeType: asset.contentType,
    width,
    height,
    thumbhash: assetThumbhash(asset),
    altText: asset.altText,
    customMetadata: asset.customMetadata as DemoRecord['customMetadata'],
    caption: asset.caption,
    watermark: asset.watermark,
    watermarkPosition: asset.watermarkPosition,
    updatedAt: asset.updatedAt,
  }
}

const demoRecordsById = new Map(
  allNodes.flatMap(({ asset }) =>
    asset ? [[asset.rowId, demoRecord(asset)] as const] : [],
  ),
)

const demoRecords: AssetRecords = {
  ...NO_ASSET_RECORDS,
  read: (id) => demoRecordsById.get(id) ?? null,
}

export function MockCmsProvider({
  doc,
  assets = false,
  assetScope,
  operations,
  children,
  fallback = null,
}: {
  /** The live demo document; enables preview snapshots serialized on request. */
  doc?: PageDocument<SchemaRegistry>
  /** Starts the demo asset service worker for examples that show images. */
  assets?: boolean
  /** Path of the pages the worker controls; the whole site by default. */
  assetScope?: string
  /** Answers operations besides the built-in ones, or in place of them. */
  operations?: readonly MockLink.MockedResponse[]
  children: ReactNode
  /** Rendered until the demo asset service worker intercepts image requests. */
  fallback?: ReactNode
}) {
  const [cache] = useState(createCmsCache)
  const [allMocks] = useState(() => [
    ...(operations ?? []),
    ...mocks,
    ...(doc ? previewMocks(doc) : []),
  ])
  const assetsReady = useAssetWorker(assets, assetScope)
  return (
    <MockedProvider mocks={allMocks} cache={cache}>
      <AssetRecordsContext value={demoRecords}>
        {assetsReady ? children : fallback}
      </AssetRecordsContext>
    </MockedProvider>
  )
}
