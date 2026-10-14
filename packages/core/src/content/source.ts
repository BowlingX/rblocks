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

/** Runs `request` with a token from `tokens`, and once more with a fresh one when the API refuses it. */
export async function withFreshToken<T>(
  tokens: ContentSource['tokens'],
  request: (authToken: string | undefined) => Promise<T>,
) {
  try {
    return await request(await tokens?.getAccessToken())
  } catch (error) {
    if (!tokens || !isUnauthenticatedError(error)) throw error
    tokens.invalidate()
    return request(await tokens.getAccessToken())
  }
}

export function contentRequest<TData, TVars>(
  source: ContentSource,
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
) {
  return withFreshToken(source.tokens, (authToken) =>
    executeGraphQL(document, variables, {
      endpoint: source.endpoint,
      fetchFn: source.fetchFn,
      fetchInit: source.fetchInit,
      authToken,
    }),
  )
}
