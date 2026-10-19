import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import {
  executeGraphQL,
  type ExecuteGraphQLOptions,
} from '#cms/execute-graphql.js'

/** Sends one operation and resolves with its data, such as a client forwarding a user's token. */
export type ContentRequest = <TData, TVars>(
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
  init?: { signal?: AbortSignal | undefined },
) => Promise<TData>

/** Where content requests go over HTTP and the tokens they carry; omit `tokens` for anonymous requests. */
export type HttpContentSource = Pick<
  ExecuteGraphQLOptions,
  'endpoint' | 'fetchFn' | 'fetchInit' | 'tokens'
> & { request?: never }

export type ContentSource =
  | HttpContentSource
  | {
      /** Sends every request in place of the HTTP transport. */
      request: ContentRequest
    }

export function withSignal(
  source: ContentSource,
  signal: AbortSignal | undefined,
): ContentSource {
  if (!source.request) {
    return { ...source, fetchInit: { ...source.fetchInit, signal } }
  }
  const { request } = source
  return {
    request: (document, variables) => request(document, variables, { signal }),
  }
}

export function contentRequest<TData, TVars>(
  source: ContentSource,
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
) {
  return source.request
    ? source.request(document, variables)
    : executeGraphQL(document, variables, source)
}
