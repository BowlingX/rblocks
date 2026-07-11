import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { type ExecutionResult, print } from 'graphql'

export interface ExecuteGraphQLOptions {
  /** Override the GraphQL endpoint (defaults to `process.env.BLOCKS_GRAPHQL_URL` or `/api/graphql`). */
  endpoint?: string
  authToken?: string
  fetchInit?: RequestInit
  /** Defaults to global `fetch`. Override for tests. */
  fetchFn?: typeof fetch
}

function endpointOf(options?: ExecuteGraphQLOptions): string {
  if (options?.endpoint) return options.endpoint
  const fromEnv =
    typeof process === 'undefined'
      ? null
      : (process.env['BLOCKS_GRAPHQL_URL'] ?? null)
  return fromEnv ?? '/api/graphql'
}

export async function executeGraphQL<TData, TVars>(
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
  options?: ExecuteGraphQLOptions,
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
  const response = await (options?.fetchFn ?? fetch)(endpointOf(options), init)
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
