import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import {
  executeGraphQL,
  type ExecuteGraphQLOptions,
} from '#cms/execute-graphql.js'

/** Where content requests go and the tokens they carry; omit `tokens` for anonymous requests. */
export type ContentSource = Pick<
  ExecuteGraphQLOptions,
  'endpoint' | 'fetchFn' | 'fetchInit' | 'tokens'
>

export const withSignal = (
  source: ContentSource,
  signal: AbortSignal | undefined,
): ContentSource => ({
  ...source,
  fetchInit: { ...source.fetchInit, signal },
})

export function contentRequest<TData, TVars>(
  source: ContentSource,
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
) {
  return executeGraphQL(document, variables, source)
}
