import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type { DocumentNode } from 'postgraphile/graphql'

import { randomUUID } from 'node:crypto'
import { print } from 'postgraphile/graphql'
import { beforeAll, expect } from 'vitest'

import { SESSION_TOKEN_COOKIE } from '#lib/auth.js'
import { PUBLISH_CLIENT_SCOPES } from '#lib/oauth-scopes.js'
import { RESET_PASSWORD_PREFIX } from '#lib/users/invite-passkey.js'

import {
  bearerHeaders,
  createTestOAuthClient,
  fetchClientCredentialsToken,
} from './oauth.js'
import { createTestRuntime, getCtx, setCtx } from './test-context.js'

export function setup() {
  beforeAll(async () => {
    await using stack = new AsyncDisposableStack()
    setCtx(await createTestRuntime(stack, { pool: getDbPool() }))
    const owned = stack.move()
    return async () => {
      setCtx(null)
      await owned.disposeAsync()
    }
  })
}

export function getTestApp() {
  return getCtx().app
}

export function getTestAuth() {
  return getCtx().auth
}

export function getAuthPool() {
  return getCtx().authPool
}

export function errorCode(errors: unknown[] | undefined) {
  const [first] = (errors ?? []) as { extensions?: { code?: string } }[]
  return first?.extensions?.code
}

export const extensionsOf = (errors: readonly unknown[] | undefined) =>
  (errors as { extensions?: Record<string, unknown> }[] | undefined)?.[0]
    ?.extensions

export const fieldErrorsOf = (errors: readonly unknown[] | undefined) =>
  (errors as { extensions?: { fieldErrors?: unknown[] } }[] | undefined)?.[0]
    ?.extensions?.fieldErrors

export function uniqueId(prefix: string): string {
  return `${prefix}-${randomUUID()}`
}

export function authedPost(headers: Headers, path: string, body: unknown) {
  return getTestApp().request(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...Object.fromEntries(headers.entries()),
    },
    body: JSON.stringify(body),
  })
}

/** An invited user: an account without any way to sign in yet. */
export async function createInvitee(
  email = `${uniqueId('invitee')}@example.com`,
) {
  const { user } = await getCtx().auth.api.createUser({
    body: { email, name: 'Invitee' },
  })
  return user
}

/** A reset-password token as invitation links carry it; negative `expiresInMs` makes it expired. */
export async function createInviteToken(
  userId: string,
  expiresInMs = 3_600_000,
) {
  const token = uniqueId('invite')
  const { internalAdapter } = await getCtx().auth.$context
  await internalAdapter.createVerificationValue({
    identifier: `${RESET_PASSWORD_PREFIX}${token}`,
    value: userId,
    expiresAt: new Date(Date.now() + expiresInMs),
  })
  return token
}

export function resetPasswordWithToken(token: string) {
  return authedPost(new Headers(), '/api/auth/reset-password', {
    token,
    newPassword: 'chosen-password-123',
  })
}

export async function createTestUser(
  email = 'test@example.com',
  password = 'test-password-123',
  name = 'Test User',
) {
  const { auth } = getCtx()
  const { user } = await auth.api.createUser({
    body: { email, password, name },
  })
  return user
}

/** A fresh user with a signed-in session. */
export async function signedInUser(prefix: string) {
  const user = await createTestUser(`${uniqueId(prefix)}@example.com`)
  const { headers } = await loginTestUser(user.id)
  return { userId: user.id, headers }
}

export async function setUserRole(userId: string, role: string) {
  const { authPool } = getCtx()
  await authPool.query(`update "user" set role = $1 where id = $2`, [
    role,
    userId,
  ])
}

export function loginTestUser(userId: string) {
  const { testHelpers } = getCtx()
  return testHelpers.login({ userId })
}

export async function sessionTokens(userId: string) {
  const { authPool } = getCtx()
  const { rows } = await authPool.query<{ token: string }>(
    `select token from "session" where "userId" = $1`,
    [userId],
  )
  return rows.map((row) => row.token)
}

export async function revokeUserSessions(userId: string) {
  const { authPool } = getCtx()
  await authPool.query(`delete from "session" where "userId" = $1`, [userId])
}

/** Revokes the consent the user gave `clientId`, as better-auth's delete-consent does. */
export async function revokeConsent(userId: string, clientId: string) {
  const { authPool } = getCtx()
  await authPool.query(
    `delete from "oauthConsent" where "userId" = $1 and "clientId" = $2`,
    [userId, clientId],
  )
}

interface GraphQLRequestArgs {
  query: DocumentNode | string
  variables?: Record<string, unknown>
  headers?: Headers | Record<string, string>
}

/** Posts a GraphQL request to the test app and returns the raw response. */
export function postGraphQL(args: GraphQLRequestArgs) {
  const headers = new Headers(args.headers)
  if (!headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }
  return getCtx().app.request('/api/graphql', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: typeof args.query === 'string' ? args.query : print(args.query),
      variables: args.variables,
    }),
  })
}

export async function runGraphQLQuery<TData, TVariables>(args: {
  query: TypedDocumentNode<TData, TVariables>
  variables?: TVariables
  headers?: Headers | Record<string, string>
}): Promise<{ data?: TData; errors?: unknown[] }>
export async function runGraphQLQuery(args: {
  query: string
  variables?: Record<string, unknown>
  headers?: Headers | Record<string, string>
}): Promise<{ data?: Record<string, unknown>; errors?: unknown[] }>
export async function runGraphQLQuery(
  args: GraphQLRequestArgs,
): Promise<{ data?: unknown; errors?: unknown[] }> {
  const response = await postGraphQL(args)
  return response.json() as Promise<{ data?: unknown; errors?: unknown[] }>
}

export function runAuthenticatedGraphQLQuery<TData, TVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  headers: Headers | Record<string, string>,
  variables?: TVariables,
) {
  return runGraphQLQuery({ query, variables, headers })
}

export function firstAssetNode<TNode>(result: {
  errors?: unknown[]
  data?: { assets?: { nodes: readonly TNode[] } | null } | null
}): NonNullable<TNode> {
  expect(result.errors).toBeUndefined()
  const node = result.data?.assets?.nodes[0]
  expect(node).toBeDefined()
  return node!
}

export function runAnonymousGraphQLQuery<TData, TVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
) {
  return runGraphQLQuery({ query, variables })
}

/**
 * Headers carrying an OAuth client_credentials bearer for the service identity
 * (scopes default to OAUTH_SCOPES → content:read_published + publish:read).
 * This is how the public renderer reads published content after the anon
 * lockdown.
 */
export async function serviceBearerHeaders(
  scopes: readonly string[] = PUBLISH_CLIENT_SCOPES,
): Promise<Record<string, string>> {
  const client = await createTestOAuthClient({ scopes: [...scopes] })
  const token = await fetchClientCredentialsToken(getTestApp(), client)
  return bearerHeaders(token.access_token)
}

/** The session cookie a response sets, with its attributes. */
export function sessionSetCookie(response: Response) {
  return response.headers
    .getSetCookie()
    .find((entry) => entry.startsWith(`${SESSION_TOKEN_COOKIE}=`))
}
