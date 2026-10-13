import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import type {
  FetchDraftPageBySlugQueryVariables,
  FetchedVariantFragment as FetchedVariantData,
  FetchPublishedPageBySlugQueryVariables,
} from '#gql/graphql.js'

import { useFragment, type FragmentType } from '#gql/fragment-masking.js'

import type { StaticDocument } from './types.js'

import {
  executeGraphQL,
  type ExecuteGraphQLOptions,
} from '../execute-graphql.js'
import {
  FetchDraftPageBySlugQuery as DraftPageDoc,
  FetchDraftSymbolBySlugQuery as DraftSymbolDoc,
  FetchedVariantFragment,
  FetchPublishedPageBySlugQuery as PublishedPageDoc,
  FetchPublishedSymbolBySlugQuery as PublishedSymbolDoc,
} from './operations.js'

export interface FetchOptions extends ExecuteGraphQLOptions {
  /** Variant time-window selector. Defaults to `now()` server-side. */
  at?: Date
  /** Draft variant rowId. Implies draft mode; requires correctly scoped `authToken` to satisfy RLS. */
  variantId?: string
}

export type FetchedDocumentVariant = Omit<
  FetchedVariantData,
  ' $fragmentName' | 'publishedMetadata'
>

export type FetchedDocumentMetadata = FetchedVariantData['publishedMetadata']

export interface FetchedDocument {
  staticDoc: StaticDocument
  metadata: FetchedDocumentMetadata
  variant: FetchedDocumentVariant
  /**
   * `document.id` of every symbol embedded transitively in `staticDoc`.
   * Should be used as cache tags so symbol republishes invalidate this page.
   */
  inlinedSymbolIds: string[]
}

type VariantRef = FragmentType<typeof FetchedVariantFragment> | null | undefined

function buildResult(
  resolvedDocument: unknown,
  variantRef: VariantRef,
  inlinedSymbolIds: readonly string[] | null | undefined,
) {
  if (!resolvedDocument || typeof resolvedDocument !== 'object') return null
  if (!variantRef) return null
  // oxlint-disable-next-line react-hooks/rules-of-hooks
  const data = useFragment(FetchedVariantFragment, variantRef)
  const { publishedMetadata, ...variant } = data
  return {
    staticDoc: resolvedDocument as StaticDocument,
    metadata: publishedMetadata ?? null,
    variant,
    inlinedSymbolIds: inlinedSymbolIds ? [...inlinedSymbolIds] : [],
  }
}

interface ResolvedNode {
  resolvedDocument?: unknown
  activeVariant?: VariantRef
  inlinedSymbolIds: readonly string[]
}

interface SlugQueries<TDraft, TPublished> {
  draft: TypedDocumentNode<TDraft, FetchDraftPageBySlugQueryVariables>
  readDraft: (data: TDraft) => ResolvedNode | null | undefined
  published: TypedDocumentNode<
    TPublished,
    FetchPublishedPageBySlugQueryVariables
  >
  readPublished: (data: TPublished) => ResolvedNode | null | undefined
}

const isoStringOrNull = (date: Date | undefined) => date?.toISOString() ?? null

async function fetchBySlug<TDraft, TPublished>(
  slugPath: string,
  options: FetchOptions | undefined,
  queries: SlugQueries<TDraft, TPublished>,
) {
  const { variantId, at } = options ?? {}
  const node = variantId
    ? queries.readDraft(
        await executeGraphQL(queries.draft, { slugPath, variantId }, options),
      )
    : queries.readPublished(
        await executeGraphQL(
          queries.published,
          { slugPath, at: isoStringOrNull(at) },
          options,
        ),
      )
  if (!node) return null
  return buildResult(
    node.resolvedDocument,
    node.activeVariant,
    node.inlinedSymbolIds,
  )
}

export function fetchDocumentBySlug(slugPath: string, options?: FetchOptions) {
  return fetchBySlug(slugPath, options, {
    draft: DraftPageDoc,
    readDraft: ({ resolvePage: node }) =>
      node?.__typename === 'PageNode' ? node : null,
    published: PublishedPageDoc,
    readPublished: (data) => data.resolvePublishedPage,
  })
}

export function fetchSymbolBySlug(slugPath: string, options?: FetchOptions) {
  return fetchBySlug(slugPath, options, {
    draft: DraftSymbolDoc,
    readDraft: ({ resolveSymbol: node }) =>
      node?.__typename === 'Symbol' ? node : null,
    published: PublishedSymbolDoc,
    readPublished: ({ resolvePublishedSymbol: node }) =>
      node?.__typename === 'Symbol' ? node : null,
  })
}
