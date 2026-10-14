import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import type { TokenClient } from '#utils/cached-token-client.js'

import {
  executeGraphQL,
  type ExecuteGraphQLOptions,
  isUnauthenticatedError,
} from '#cms/execute-graphql.js'

/** Where content requests go and the token they carry. */
export interface ContentSource extends Pick<
  ExecuteGraphQLOptions,
  'endpoint' | 'fetchFn' | 'fetchInit'
> {
  /** Bearer tokens, replaced once when refused; omit for anonymous requests. */
  tokens?: Pick<TokenClient, 'getAccessToken' | 'invalidate'>
}

export const withSignal = (
  source: ContentSource,
  signal: AbortSignal | undefined,
): ContentSource => ({
  ...source,
  fetchInit: { ...source.fetchInit, signal },
})

export async function contentRequest<TData, TVars>(
  source: ContentSource,
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
) {
  const send = async () =>
    executeGraphQL(document, variables, {
      endpoint: source.endpoint,
      fetchFn: source.fetchFn,
      fetchInit: source.fetchInit,
      authToken: await source.tokens?.getAccessToken(),
    })
  try {
    return await send()
  } catch (error) {
    if (!source.tokens || !isUnauthenticatedError(error)) throw error
    source.tokens.invalidate()
    return send()
  }
}
