'use client'

import { type ReactNode, useEffect, useState } from 'react'

import type { TypedDocumentNode } from '@apollo/client'
import type { GraphQLCodegenDataMasking } from '@apollo/client/masking'
import type { MockLink } from '@apollo/client/testing'
import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { ResultOf, VariablesOf } from '@rblocks/core/cms/tree-core'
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
  type DemoImage,
  MARKETING_FOLDER_ID,
  demoImageDataUrl,
} from './demo-assets'
import { snapshotFromDoc } from './preview-snapshot'

type DataOf<T> = GraphQLCodegenDataMasking.Unmasked<ResultOf<T>>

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

type AssetFolderRows = NonNullable<
  DataOf<typeof FetchAssetFolderSubtreeQuery>['subtree']
>['nodes']

const assetFolderRows: AssetFolderRows = [
  {
    __typename: 'AssetFolder',
    rowId: MARKETING_FOLDER_ID,
    parentId: null,
    slug: 'marketing',
    slugPath: 'marketing',
    orderIndex: 'a0',
    sortPath: 'a0',
    name: 'Marketing',
    nodeType: 'folder',
  },
]

type GalleryConnection = NonNullable<
  DataOf<typeof AssetFolderNodesQuery>['assetFolderNodes']
>
type GalleryNode = Extract<
  NonNullable<GalleryConnection['nodes'][number]>,
  { __typename?: 'AssetNode' }
>

interface DemoMedia {
  id: string
  name: string
  filename: string
}

function nodeShell(
  media: DemoMedia,
  parentId: string | null,
): Omit<GalleryNode, 'asset'> {
  return {
    __typename: 'AssetNode',
    rowId: `node-${media.id}`,
    parentId,
    slug: media.filename,
    name: media.name,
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
  createdAt: '2026-06-01T10:00:00Z',
  updatedAt: '2026-06-01T10:00:00Z',
} as const

function imageAssetNode(
  image: DemoImage,
  parentId: string | null = null,
): GalleryNode {
  const url = demoImageDataUrl(image)
  return {
    ...nodeShell(image, parentId),
    asset: {
      ...baseAsset,
      watermark: image.watermark,
      watermarkPosition: image.watermarkPosition,
      __typename: 'ImageAsset',
      rowId: image.id,
      category: 'image',
      contentType: 'image/jpeg',
      originalFilename: image.filename,
      sizeBytes: '1048576',
      downloadUrl: assetProxyUrl(image.id),
      thumbnailUrl: url,
      previewUrl: url,
      width: image.width,
      height: image.height,
      thumbhash: DEMO_THUMBHASH,
    },
  }
}

const videoAssetNode: GalleryNode = {
  ...nodeShell(DEMO_VIDEO, null),
  orderIndex: 'a9',
  asset: {
    ...baseAsset,
    __typename: 'VideoAsset',
    rowId: DEMO_VIDEO.id,
    category: 'video',
    contentType: 'video/mp4',
    originalFilename: DEMO_VIDEO.filename,
    sizeBytes: '10485760',
    downloadUrl: assetProxyUrl(DEMO_VIDEO.id),
    thumbnailUrl: null,
    previewUrl: null,
    width: DEMO_VIDEO.width,
    height: DEMO_VIDEO.height,
    durationSeconds: 42,
  },
}

const rootNodes: GalleryNode[] = [
  ...DEMO_IMAGES.slice(0, 3).map((image) => imageAssetNode(image)),
  videoAssetNode,
]

const marketingNodes: GalleryNode[] = DEMO_IMAGES.slice(3).map((image) =>
  imageAssetNode(image, MARKETING_FOLDER_ID),
)

const allNodes: GalleryNode[] = [...rootNodes, ...marketingNodes]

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

function mockOperation<
  // oxlint-disable-next-line no-explicit-any
  TQuery extends TypedDocumentNode<any, any>,
>(
  query: TQuery,
  data: (variables: VariablesOf<TQuery>) => DataOf<TQuery>,
): MockLink.MockedResponse<ResultOf<TQuery>, VariablesOf<TQuery>> {
  return {
    request: { query, variables: () => true },
    maxUsageCount: Number.POSITIVE_INFINITY,
    delay: 120,
    result: (variables) => ({ data: data(variables) }),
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
        variables.folderId === MARKETING_FOLDER_ID ? marketingNodes : rootNodes,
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

function useAssetWorker(enabled: boolean) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const markReady = () => {
      if (!cancelled) setReady(true)
    }
    if (typeof window !== 'undefined') {
      import('./asset-worker')
        .then(({ startAssetWorker }) => startAssetWorker())
        .then(markReady, markReady)
    }
    return () => {
      cancelled = true
    }
  }, [enabled])
  return ready || !enabled
}

function demoRecord(
  media: Pick<
    DemoImage,
    'width' | 'height' | 'watermark' | 'watermarkPosition'
  >,
  image: boolean,
) {
  return {
    mimeType: image ? 'image/jpeg' : 'video/mp4',
    width: media.width,
    height: media.height,
    thumbhash: image ? DEMO_THUMBHASH : null,
    altText: null,
    customMetadata: {},
    caption: null,
    watermark: media.watermark,
    watermarkPosition: media.watermarkPosition,
    updatedAt: baseAsset.updatedAt,
  }
}

const demoRecordsById = new Map([
  ...DEMO_IMAGES.map((image) => [image.id, demoRecord(image, true)] as const),
  [DEMO_VIDEO.id, demoRecord(DEMO_VIDEO, false)] as const,
])

const demoRecords: AssetRecords = {
  ...NO_ASSET_RECORDS,
  read: (id) => demoRecordsById.get(id) ?? null,
}

export function MockCmsProvider({
  doc,
  assets = false,
  children,
  fallback = null,
}: {
  /** The live demo document; enables preview snapshots serialized on request. */
  doc?: PageDocument<SchemaRegistry>
  /** Starts the demo asset service worker for examples that show images. */
  assets?: boolean
  children: ReactNode
  /** Rendered until the demo asset service worker intercepts image requests. */
  fallback?: ReactNode
}) {
  const [cache] = useState(createCmsCache)
  const [allMocks] = useState(() =>
    doc ? [...mocks, ...previewMocks(doc)] : mocks,
  )
  const assetsReady = useAssetWorker(assets)
  return (
    <MockedProvider mocks={allMocks} cache={cache}>
      <AssetRecordsContext value={demoRecords}>
        {assetsReady ? children : fallback}
      </AssetRecordsContext>
    </MockedProvider>
  )
}
