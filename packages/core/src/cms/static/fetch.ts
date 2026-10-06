import type {
  FetchDraftPageBySlugQuery,
  FetchDraftPageBySlugQueryVariables,
  FetchDraftSymbolBySlugQuery,
  FetchDraftSymbolBySlugQueryVariables,
  FetchedVariantFragment as FetchedVariantData,
  FetchPublishedPageBySlugQuery,
  FetchPublishedPageBySlugQueryVariables,
  FetchPublishedSymbolBySlugQuery,
  FetchPublishedSymbolBySlugQueryVariables,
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

export async function fetchDocumentBySlug(
  slugPath: string,
  options?: FetchOptions,
) {
  if (options?.variantId) {
    const data = await executeGraphQL<
      FetchDraftPageBySlugQuery,
      FetchDraftPageBySlugQueryVariables
    >(DraftPageDoc, { slugPath, variantId: options.variantId }, options)
    const node = data.resolvePage
    if (node?.__typename !== 'PageNode') return null
    return buildResult(
      node.resolvedDocument,
      node.activeVariant,
      node.inlinedSymbolIds,
    )
  }
  const data = await executeGraphQL<
    FetchPublishedPageBySlugQuery,
    FetchPublishedPageBySlugQueryVariables
  >(
    PublishedPageDoc,
    { slugPath, at: options?.at?.toISOString() ?? null },
    options,
  )
  const node = data.resolvePublishedPage
  if (!node) return null
  return buildResult(
    node.resolvedDocument,
    node.activeVariant,
    node.inlinedSymbolIds,
  )
}

export async function fetchSymbolBySlug(
  slugPath: string,
  options?: FetchOptions,
) {
  if (options?.variantId) {
    const data = await executeGraphQL<
      FetchDraftSymbolBySlugQuery,
      FetchDraftSymbolBySlugQueryVariables
    >(DraftSymbolDoc, { slugPath, variantId: options.variantId }, options)
    const node = data.resolveSymbol
    if (node?.__typename !== 'Symbol') return null
    return buildResult(
      node.resolvedDocument,
      node.activeVariant,
      node.inlinedSymbolIds,
    )
  }
  const data = await executeGraphQL<
    FetchPublishedSymbolBySlugQuery,
    FetchPublishedSymbolBySlugQueryVariables
  >(
    PublishedSymbolDoc,
    { slugPath, at: options?.at?.toISOString() ?? null },
    options,
  )
  const node = data.resolvePublishedSymbol
  if (node?.__typename !== 'Symbol') return null
  return buildResult(
    node.resolvedDocument,
    node.activeVariant,
    node.inlinedSymbolIds,
  )
}
