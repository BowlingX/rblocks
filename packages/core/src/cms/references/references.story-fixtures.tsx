import { type PropsWithChildren, useState } from 'react'

import type { Decorator } from '@storybook/react-vite'

import { ApolloProvider } from '@apollo/client/react'
import { HttpResponse, type RequestHandler, delay } from 'msw'
import { MemoryRouter } from 'react-router'

import type { DocumentStatus } from '#gql/graphql.js'

import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'

import {
  type NodeUsagesQuery,
  mockItemUsagesQueryBlocks,
  mockNodeUsagesQueryBlocks,
  mockPublishReferenceWarningsQueryBlocks,
} from '../static/__mocks__/msw.js'
import { groupUsages } from './group-usages.js'

type UsageReference = NodeUsagesQuery['treeNodeUsages'] extends
  | { nodes: readonly (infer Node)[] }
  | null
  | undefined
  ? NonNullable<Node>
  : never

interface SourceOptions {
  name: string
  slugPath: string
  tree?: 'page' | 'symbol'
  variant?: string
  status?: DocumentStatus
  inPublished?: boolean
}

let sequence = 0
const nextId = (prefix: string) =>
  `${prefix}-0000-7000-8000-${String(++sequence).padStart(12, '0')}`

function documentOf(
  rowId: string,
  { name, slugPath, tree = 'page' }: SourceOptions,
) {
  return {
    __typename: 'Document' as const,
    rowId,
    location: {
      __typename: 'DocumentLocation' as const,
      documentId: rowId,
      tree: tree === 'page' ? ('document' as const) : ('symbol' as const),
      nodeRowId: nextId('0199a000'),
      name,
      slugPath,
    },
  }
}

function variantOf(source: SourceOptions) {
  return {
    __typename: 'DocumentVariant' as const,
    rowId: nextId('0199b000'),
    displayName: source.variant ?? 'Default',
    status: source.status ?? (source.inPublished ? 'published' : 'draft'),
    document: documentOf(nextId('0199c000'), source),
  }
}

function flags(source: SourceOptions) {
  return {
    rowId: nextId('0199d000'),
    inDraft: true,
    inPublished: source.inPublished ?? false,
    variant: variantOf(source),
    sourceItem: null,
  }
}

/** An asset placement in a page or symbol. */
export function assetUsage(
  source: SourceOptions,
  asset = 'hero.jpg',
): UsageReference {
  return {
    __typename: 'AssetReference',
    kind: 'asset',
    ...flags(source),
    asset: {
      __typename: 'ImageAsset',
      rowId: nextId('0199e000'),
      originalFilename: asset,
    },
  }
}

type DocumentTarget = Extract<
  UsageReference,
  { document?: unknown }
>['document']

function documentRef(
  source: SourceOptions,
  document: DocumentTarget,
  kind: 'link' | 'symbol',
): UsageReference {
  return kind === 'link'
    ? { __typename: 'DocumentLinkReference', kind, ...flags(source), document }
    : { __typename: 'SymbolReference', kind, ...flags(source), document }
}

/** A link to (or symbol embed of) a document. */
export function documentUsage(
  source: SourceOptions,
  target: SourceOptions,
  kind: 'link' | 'symbol' = 'link',
): UsageReference {
  const document = documentOf(nextId('0199f000'), target)
  return documentRef(source, { ...document, deletedName: null }, kind)
}

/** A link to (or symbol embed of) a document in the Trash. */
export function trashedDocumentUsage(
  source: SourceOptions,
  name: string,
  kind: 'link' | 'symbol' = 'link',
): UsageReference {
  const document = {
    __typename: 'Document' as const,
    rowId: nextId('0199f000'),
    location: null,
    deletedName: name,
  }
  return documentRef(source, document, kind)
}

function itemOf(title: string, collection: string) {
  return {
    __typename: 'CollectionItem' as const,
    rowId: nextId('0199a100'),
    draftTitle: title,
    collection: {
      __typename: 'Collection' as const,
      rowId: `collection-${collection}`,
      name: collection,
    },
  }
}

/** A reference to a category item, placed in a page. */
export function itemUsage(
  source: SourceOptions,
  category = 'News',
): UsageReference {
  return {
    __typename: 'ItemReference',
    kind: 'item',
    ...flags(source),
    item: itemOf(category, 'categories'),
  }
}

export function fromPost(usage: UsageReference, title: string): UsageReference {
  return {
    ...usage,
    variant: null,
    sourceItem: itemOf(title, 'posts'),
  }
}

export const ASSET_USAGES = [
  assetUsage({ name: 'Home', slugPath: 'home', inPublished: true }),
  assetUsage({
    name: 'Summer sale',
    slugPath: 'campaigns/summer-sale',
    variant: 'Weekend',
  }),
  assetUsage({ name: 'Footer', slugPath: 'navigation/footer', tree: 'symbol' }),
]

const PRICING = { name: 'Pricing', slugPath: 'pricing' }

export const DOCUMENT_USAGES = [
  documentUsage({ name: 'Home', slugPath: 'home', inPublished: true }, PRICING),
  documentUsage(
    {
      name: 'Header',
      slugPath: 'navigation/header',
      tree: 'symbol',
    },
    PRICING,
    'symbol',
  ),
  documentUsage({ name: 'Plans', slugPath: 'plans' }, PRICING),
]

export const SUBTREE_USAGES = [
  assetUsage({ name: 'Home', slugPath: 'home', inPublished: true }, 'logo.svg'),
  assetUsage({ name: 'About', slugPath: 'about' }, 'team.jpg'),
  assetUsage({ name: 'Careers', slugPath: 'about/careers' }, 'office.jpg'),
]

export const SAMPLE_USAGES = { rows: groupUsages(ASSET_USAGES) }

const PAGE_SIZE = 50

function usageConnection(
  refs: readonly UsageReference[],
  { after, first }: { after?: string | null; first?: number | null },
) {
  const start = after ? Number(after) : 0
  const end = start + (first ?? PAGE_SIZE)
  return {
    __typename: 'ContentRefConnection' as const,
    nodes: refs.slice(start, end),
    pageInfo: {
      __typename: 'PageInfo' as const,
      hasNextPage: end < refs.length,
      endCursor: String(end),
    },
    totalCount: refs.length,
  }
}

/** Serves the refs page by page. */
export function nodeUsagesHandler(refs: readonly UsageReference[]) {
  return mockNodeUsagesQueryBlocks(({ variables }) =>
    HttpResponse.json({
      data: { treeNodeUsages: usageConnection(refs, variables) },
    }),
  )
}

/** A story `beforeEach` that serves the refs. */
export function serveUsages(refs: readonly UsageReference[]) {
  return ({
    msw,
  }: {
    msw: { use: (...handlers: RequestHandler[]) => void }
  }) => {
    msw.use(nodeUsagesHandler(refs))
  }
}

export function itemUsagesHandler(refs: readonly UsageReference[]) {
  return mockItemUsagesQueryBlocks(({ variables }) =>
    HttpResponse.json({
      data: { collectionItemUsages: usageConnection(refs, variables) },
    }),
  )
}

export function publishWarningsHandler(refs: readonly UsageReference[]) {
  return mockPublishReferenceWarningsQueryBlocks(({ variables }) =>
    HttpResponse.json({
      data: { publishReferenceWarnings: usageConnection(refs, variables) },
    }),
  )
}

export const pendingUsagesHandler = mockNodeUsagesQueryBlocks(() =>
  delay('infinite'),
)

export const failingUsagesHandler = mockNodeUsagesQueryBlocks(() =>
  HttpResponse.json({ errors: [{ message: 'Permission denied' }] }),
)

function UsageProviders({ children }: PropsWithChildren) {
  const [client] = useState(createStoryApolloClient)
  return (
    <MemoryRouter>
      <ApolloProvider client={client}>{children}</ApolloProvider>
    </MemoryRouter>
  )
}

/** Router for the editor links and a fresh Apollo client per story for the usage queries. */
export const withUsageProviders: Decorator = (Story) => (
  <UsageProviders>
    <Story />
  </UsageProviders>
)
