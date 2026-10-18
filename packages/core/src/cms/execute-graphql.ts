import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import {
  type DocumentNode,
  type ExecutionResult,
  print,
  getOperationAST,
} from 'graphql'

import type { TokenClient } from '#utils/cached-token-client.js'

import { FORBIDDEN_CODE, UNAUTHENTICATED_CODE } from '#auth-actions'
import { withSpan } from '#observability'

export interface GraphQLErrorEntry {
  message: string
  code: string | null
}

/** Carries the individual errors the API answered with, so a caller can tell an expired token from a real failure. */
export class GraphQLRequestError extends Error {
  readonly status: number
  readonly errors: readonly GraphQLErrorEntry[]
  readonly codes: readonly string[]

  constructor(
    message: string,
    status: number,
    errors: readonly GraphQLErrorEntry[],
  ) {
    super(message)
    this.name = 'GraphQLRequestError'
    this.status = status
    this.errors = errors
    this.codes = errors.flatMap((entry) => (entry.code ? [entry.code] : []))
  }
}

export function hasErrorCode(error: unknown, code: string) {
  return error instanceof GraphQLRequestError && error.codes.includes(code)
}

export function isUnauthenticatedError(error: unknown) {
  if (!(error instanceof GraphQLRequestError)) return false
  return error.status === 401 || error.codes.includes(UNAUTHENTICATED_CODE)
}

export function isForbiddenError(error: unknown) {
  if (!(error instanceof GraphQLRequestError)) return false
  return error.status === 403 || error.codes.includes(FORBIDDEN_CODE)
}

/**
 * Whether a request failure may pass on its own: a network error (`fetch`
 * rejects with a `TypeError`) or a 5xx answer. Anything else — a 4xx, a
 * response carrying errors, a malformed body — is a definitive answer.
 */
export function isTransientRequestError(error: unknown) {
  if (error instanceof GraphQLRequestError) return error.status >= 500
  return error instanceof TypeError
}

export interface ExecuteGraphQLOptions {
  /** Override the GraphQL endpoint (defaults to `process.env.BLOCKS_GRAPHQL_URL` or `/api/graphql`). */
  endpoint?: string
  authToken?: string
  /** Bearer tokens in place of `authToken`; a refused one is replaced once. */
  tokens?: Pick<TokenClient, 'getAccessToken' | 'invalidate'>
  fetchInit?: RequestInit
  /** Defaults to global `fetch`. Override for tests. */
  fetchFn?: typeof fetch
}

function endpointOf(options?: ExecuteGraphQLOptions) {
  if (options?.endpoint) return options.endpoint
  const fromEnv =
    typeof process === 'undefined'
      ? null
      : (process.env['BLOCKS_GRAPHQL_URL'] ?? null)
  return fromEnv ?? '/api/graphql'
}

const printedDocuments = new WeakMap<DocumentNode, string>()

function printDocument(document: DocumentNode) {
  let query = printedDocuments.get(document)
  if (query === undefined) {
    query = print(document)
    printedDocuments.set(document, query)
  }
  return query
}

export async function executeGraphQL<TData, TVars>(
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
  options?: ExecuteGraphQLOptions,
) {
  const tokens = options?.tokens
  if (!tokens)
    return sendGraphQL(document, variables, options, options?.authToken)
  const token = await tokens.getAccessToken()
  try {
    return await sendGraphQL(document, variables, options, token)
  } catch (error) {
    if (!isUnauthenticatedError(error)) throw error
    tokens.invalidate(token)
    return sendGraphQL(
      document,
      variables,
      options,
      await tokens.getAccessToken(),
    )
  }
}

function requestInit(
  query: string,
  variables: unknown,
  fetchInit: RequestInit | undefined,
  authToken: string | undefined,
): RequestInit {
  const headers = new Headers({
    'content-type': 'application/json',
    accept: 'application/json',
    ...(authToken && { authorization: `Bearer ${authToken}` }),
  })
  new Headers(fetchInit?.headers).forEach((value, key) => {
    headers.set(key, value)
  })
  return {
    ...fetchInit,
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  }
}

async function dataOf<TData>(response: Response) {
  if (!response.ok) {
    throw new GraphQLRequestError(
      `GraphQL request failed: ${response.status}`,
      response.status,
      [],
    )
  }
  const json = (await response.json()) as ExecutionResult<TData>
  if (json.errors?.length) {
    throw new GraphQLRequestError(
      `GraphQL errors: ${json.errors.map((e) => e.message).join('; ')}`,
      response.status,
      json.errors.map((entry) => {
        const code = entry.extensions?.['code']
        return {
          message: entry.message,
          code: typeof code === 'string' ? code : null,
        }
      }),
    )
  }
  if (!json.data) {
    throw new Error('GraphQL response missing data')
  }
  return json.data
}

async function sendGraphQL<TData, TVars>(
  document: TypedDocumentNode<TData, TVars>,
  variables: TVars,
  options: ExecuteGraphQLOptions | undefined,
  authToken: string | undefined,
) {
  const operation = getOperationAST(document)
  return await withSpan(
    'rblocks.graphql.request',
    {
      'graphql.operation.name': operation?.name?.value ?? 'anonymous',
      'graphql.operation.type': operation?.operation ?? 'query',
    },
    async () => {
      const init = requestInit(
        printDocument(document),
        variables,
        options?.fetchInit,
        authToken,
      )
      const response = await (options?.fetchFn ?? fetch)(
        endpointOf(options),
        init,
      )
      return await dataOf<TData>(response)
    },
  )
}
