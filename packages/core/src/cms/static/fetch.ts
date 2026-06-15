import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { type ExecutionResult, print } from 'graphql'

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
  FetchDraftPageBySlugQuery as DraftPageDoc,
  FetchDraftSymbolBySlugQuery as DraftSymbolDoc,
  FetchedVariantFragment,
  FetchPublishedPageBySlugQuery as PublishedPageDoc,
  FetchPublishedSymbolBySlugQuery as PublishedSymbolDoc,
} from './operations.js'

export interface FetchOptions {
  /** Override the GraphQL endpoint (defaults to `process.env.BLOCKS_GRAPHQL_URL` or `/api/graphql`). */
  endpoint?: string
  /** Auth header for draft/published reads. */
  authToken?: string
  /** Variant time-window selector. Defaults to `now()` server-side. */
  at?: Date
  /** Draft variant rowId. Implies draft mode; requires correctly scoped `authToken` to satisfy RLS. */
  variantId?: string
  /** Forwarded to `fetch()` */
  fetchInit?: RequestInit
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
  /**
   * Slug paths of every ancestor of this page (root → self). Pages should
   * tag themselves with `pageCacheTag(slugPath)` for each entry so a publish
   * that touches any ancestor (move, delete) invalidates this page too.
   * Empty for draft fetches — draft preview doesn't go through the public
   * cache flow.
   */
  breadcrumbSlugs: string[]
}

type VariantRef = FragmentType<typeof FetchedVariantFragment> | null | undefined

function endpointOf(options?: FetchOptions): string {
  if (options?.endpoint) return options.endpoint
  const fromEnv =
    typeof process === 'undefined'
      ? null
      : (process.env['BLOCKS_GRAPHQL_URL'] ?? null)
  return fromEnv ?? '/api/graphql'
}

async function executeGraphQL<TData, TVars>(
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
  options?: FetchOptions,
): Promise<TData> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json',
  }
  if (options?.authToken) {
    headers['authorization'] = `Bearer ${options.authToken}`
  }
  const init: RequestInit = {
    ...options?.fetchInit,
    method: 'POST',
    headers: {
      ...headers,
      ...(options?.fetchInit?.headers as Record<string, string> | undefined),
    },
    body: JSON.stringify({ query: print(document), variables }),
  }
  const response = await fetch(endpointOf(options), init)
  if (!response.ok) {
    throw new Error(`GraphQL request failed: ${response.status}`)
  }
  const json = (await response.json()) as ExecutionResult<TData>
  if (json.errors?.length) {
    throw new Error(
      `GraphQL errors: ${json.errors.map((e) => e.message).join('; ')}`,
    )
  }
  if (!json.data) {
    throw new Error('GraphQL response missing data')
  }
  return json.data
}

function buildResult(
  resolvedDocument: unknown,
  variantRef: VariantRef,
  inlinedSymbolIds: readonly string[] | null | undefined,
  breadcrumbSlugs: readonly string[] = [],
): FetchedDocument | null {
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
    breadcrumbSlugs: [...breadcrumbSlugs],
  }
}

export async function fetchDocumentBySlug(
  slugPath: string,
  options?: FetchOptions,
): Promise<FetchedDocument | null> {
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
  const breadcrumbSlugs = (node.breadcrumb?.nodes ?? [])
    .map((entry) => entry?.slugPath)
    .filter((s): s is string => !!s)
  return buildResult(
    node.resolvedDocument,
    node.activeVariant,
    node.inlinedSymbolIds,
    breadcrumbSlugs,
  )
}

export async function fetchSymbolBySlug(
  slugPath: string,
  options?: FetchOptions,
): Promise<FetchedDocument | null> {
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
