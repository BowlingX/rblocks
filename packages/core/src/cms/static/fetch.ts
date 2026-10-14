import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import type {
  FetchDraftPageBySlugQueryVariables,
  FetchedVariantFragment as FetchedVariantData,
  FetchPublishedPageBySlugQueryVariables,
} from '#gql/graphql.js'

import { useFragment, type FragmentType } from '#gql/fragment-masking.js'

import type { StaticDocument } from './types.js'
import type { VariantContext } from './variant-context.js'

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
import { variantContextInput } from './variant-context.js'

export interface FetchOptions extends ExecuteGraphQLOptions {
  /** Which variant to read per document; now and no pins by default. */
  context?: VariantContext
  /** Reads the drafts of every variant instead of live content; needs an `authToken` that reads drafts. */
  drafts?: boolean
}

export type FetchedDocumentVariant = Omit<FetchedVariantData, ' $fragmentName'>

export interface FetchedDocument {
  staticDoc: StaticDocument
  /** Live meta, or the draft meta for draft reads. */
  metadata: unknown
  variant: FetchedDocumentVariant
  /**
   * `document.id` of every symbol embedded transitively in `staticDoc`.
   * Should be used as cache tags so symbol republishes invalidate this page.
   */
  inlinedSymbolIds: string[]
}

type ResolvedVariant =
  | (FragmentType<typeof FetchedVariantFragment> & { metadata?: unknown })
  | null
  | undefined

interface ResolvedNode {
  resolvedDocument?: unknown
  inlinedSymbolIds: readonly string[]
  document?: { resolvedVariant?: ResolvedVariant } | null
}

function buildResult(node: ResolvedNode) {
  const { resolvedDocument, inlinedSymbolIds } = node
  const resolvedVariant = node.document?.resolvedVariant
  if (!resolvedDocument || typeof resolvedDocument !== 'object') return null
  if (!resolvedVariant) return null
  return {
    staticDoc: resolvedDocument as StaticDocument,
    metadata: resolvedVariant.metadata ?? null,
    // oxlint-disable-next-line react-hooks/rules-of-hooks
    variant: useFragment(FetchedVariantFragment, resolvedVariant),
    inlinedSymbolIds: [...inlinedSymbolIds],
  }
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

async function fetchBySlug<TDraft, TPublished>(
  slugPath: string,
  options: FetchOptions = {},
  queries: SlugQueries<TDraft, TPublished>,
) {
  const variables = { slugPath, context: variantContextInput(options.context) }
  const node = options.drafts
    ? queries.readDraft(await executeGraphQL(queries.draft, variables, options))
    : queries.readPublished(
        await executeGraphQL(queries.published, variables, options),
      )
  return node ? buildResult(node) : null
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
