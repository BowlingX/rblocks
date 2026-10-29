import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import {
  type DocumentNode,
  type ExecutionResult,
  print,
  getOperationAST,
} from 'graphql'

import type { FieldError } from '#errors/details.js'
import type { TokenClient } from '#utils/cached-token-client.js'

import { FORBIDDEN_CODE, UNAUTHENTICATED_CODE } from '#auth-actions'
import { fieldErrorsOf } from '#errors/details.js'
import { graphqlOperationAttributes, withSpan } from '#observability'
import { fetchResponse } from '#utils/network-request-error.js'
import { HttpRequestError, retryAfterMsOf } from '#utils/request-errors.js'
import { TokenRequestError } from '#utils/token-request.js'

export interface GraphQLErrorEntry {
  message: string
  code: string | null
  /** The structured `detail` extension, such as the items holding a taken value. */
  detail?: unknown
  fieldErrors?: readonly FieldError[]
  /** What exactly the API refused, such as the condition that does not fit. */
  reason?: string
}

/** Carries the individual errors the API answered with, so a caller can tell an expired token from a real failure. */
export class GraphQLRequestError extends HttpRequestError {
  readonly errors: readonly GraphQLErrorEntry[]
  readonly codes: readonly string[]
  /** The `data` the API answered with next to its errors, such as the fields a mutation could still read; null without any. Not enumerable, so logged errors leave it out. */
  declare readonly data: unknown

  constructor(
    message: string,
    status: number,
    errors: readonly GraphQLErrorEntry[],
    answer: { data?: unknown; retryAfterMs?: number | null } = {},
  ) {
    super(message, status, answer.retryAfterMs ?? null)
    this.name = 'GraphQLRequestError'
    this.errors = errors
    this.codes = errors.flatMap((entry) => (entry.code ? [entry.code] : []))
    Object.defineProperty(this, 'data', { value: answer.data ?? null })
  }
}

export function hasErrorCode(error: unknown, code: string) {
  return error instanceof GraphQLRequestError && error.codes.includes(code)
}

export function isUnauthenticatedError(error: unknown) {
  if (!(error instanceof GraphQLRequestError)) return false
  return error.status === 401 || error.codes.includes(UNAUTHENTICATED_CODE)
}

/** Whether the API, or the token endpoint for lack of a scope, refused the request for missing rights. */
export function isForbiddenError(error: unknown) {
  if (error instanceof TokenRequestError) {
    return error.status === 403 || error.oauthError === 'invalid_scope'
  }
  if (!(error instanceof GraphQLRequestError)) return false
  return error.status === 403 || error.codes.includes(FORBIDDEN_CODE)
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

function errorEntry({
  message,
  extensions,
}: NonNullable<ExecutionResult['errors']>[number]) {
  const { code, reason } = extensions ?? {}
  return {
    message,
    code: typeof code === 'string' ? code : null,
    detail: extensions?.['detail'],
    fieldErrors: fieldErrorsOf(extensions?.['fieldErrors']) ?? undefined,
    reason: typeof reason === 'string' ? reason : undefined,
  }
}

type ErrorEntry = NonNullable<ExecutionResult['errors']>[number]

const isErrorEntry = (entry: unknown): entry is ErrorEntry =>
  typeof entry === 'object' && entry !== null

async function refusalEntries(response: Response) {
  if (response.status === 429 || response.status >= 500) return []
  const body = (await response.json().catch(() => null)) as {
    errors?: unknown
  } | null
  return Array.isArray(body?.errors)
    ? body.errors.filter(isErrorEntry).map((entry) => errorEntry(entry))
    : []
}

async function dataOf<TData>(response: Response) {
  if (!response.ok) {
    throw new GraphQLRequestError(
      `GraphQL request failed: ${response.status}`,
      response.status,
      await refusalEntries(response),
      { retryAfterMs: retryAfterMsOf(response) },
    )
  }
  const json = (await response.json()) as ExecutionResult<TData>
  if (json.errors?.length) {
    throw new GraphQLRequestError(
      `GraphQL errors: ${json.errors.map((e) => e.message).join('; ')}`,
      response.status,
      json.errors.map(errorEntry),
      { data: json.data },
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
  return await withSpan(
    'rblocks.graphql.request',
    graphqlOperationAttributes(getOperationAST(document)),
    async () => {
      const init = requestInit(
        printDocument(document),
        variables,
        options?.fetchInit,
        authToken,
      )
      const response = await fetchResponse('GraphQL request', () =>
        (options?.fetchFn ?? fetch)(endpointOf(options), init),
      )
      return await dataOf<TData>(response)
    },
  )
}
