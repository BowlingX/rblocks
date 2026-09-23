import { HttpResponse, delay } from 'msw'

import type { DocumentStatus } from '#gql/graphql.js'

import {
  type NodeUsagesQuery,
  mockNodeUsagesQueryBlocks,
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
  const node = { rowId: nextId('0199a000'), name, slugPath }
  return {
    __typename: 'Document' as const,
    rowId,
    documentTrees: {
      __typename: 'DocumentTreeConnection' as const,
      nodes:
        tree === 'page' ? [{ __typename: 'PageNode' as const, ...node }] : [],
    },
    symbolTrees: {
      __typename: 'SymbolTreeConnection' as const,
      nodes:
        tree === 'symbol' ? [{ __typename: 'Symbol' as const, ...node }] : [],
    },
    templateTrees: { __typename: 'TemplateTreeConnection' as const, nodes: [] },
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

/** A link to (or symbol embed of) a document. */
export function documentUsage(
  source: SourceOptions,
  target: SourceOptions,
  kind: 'link' | 'symbol' = 'link',
): UsageReference {
  const document = documentOf(nextId('0199f000'), target)
  return kind === 'link'
    ? { __typename: 'DocumentLinkReference', kind, ...flags(source), document }
    : { __typename: 'SymbolReference', kind, ...flags(source), document }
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

/** Grid rows for components that take rows directly, such as the guideline story. */
export const SAMPLE_USAGE_ROWS = groupUsages(ASSET_USAGES)

const PAGE_SIZE = 50

/** Serves the refs page by page; `total` defaults to their count. */
export function nodeUsagesHandler(refs: readonly UsageReference[]) {
  return mockNodeUsagesQueryBlocks(({ variables }) => {
    const start = variables.after ? Number(variables.after) : 0
    const end = start + (variables.first ?? PAGE_SIZE)
    return HttpResponse.json({
      data: {
        treeNodeUsages: {
          __typename: 'DocumentVariantRefConnection',
          nodes: refs.slice(start, end),
          pageInfo: {
            __typename: 'PageInfo',
            hasNextPage: end < refs.length,
            endCursor: String(end),
          },
          totalCount: refs.length,
        },
      },
    })
  })
}

export const pendingUsagesHandler = mockNodeUsagesQueryBlocks(() =>
  delay('infinite'),
)

export const failingUsagesHandler = mockNodeUsagesQueryBlocks(() =>
  HttpResponse.json({ errors: [{ message: 'Permission denied' }] }),
)
