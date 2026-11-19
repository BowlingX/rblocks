import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { registerAgentClient, requestClientToken } from '../helpers/oauth.js'
import {
  createTestUser,
  getAuthPool,
  getTestApp,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setup,
  setUserRole,
  uniqueId,
} from '../helpers/utils.js'

setup()

const NATIVE_APP_INPUT = {
  kind: 'app' as const,
  name: 'Desktop',
  applicationType: 'native',
  confidential: false,
  redirectUris: ['http://127.0.0.1:1234/callback'],
}

function invalidField(result: { errors?: readonly unknown[] }) {
  expect(result.errors).toHaveLength(1)
  const [error] = result.errors as Array<{
    extensions?: { code?: string; fieldErrors?: { path: string }[] }
  }>
  expect(error?.extensions?.code).toBe('INVALID_INPUT')
  return error?.extensions?.fieldErrors?.[0]?.path
}

const CreateClient = graphql(`
  mutation AdminCreateOauthClient($input: OauthClientInput!) {
    createOauthClient(input: $input) {
      clientSecret
      client {
        clientId
        name
        kind
        scopes
        hasSecret
        disabled
        redirectUris
        tokenEndpointAuthMethod
        sessionHandoff
      }
    }
  }
`)

const UpdateClient = graphql(`
  mutation AdminUpdateOauthClient(
    $clientId: String!
    $input: OauthClientUpdateInput!
  ) {
    updateOauthClient(clientId: $clientId, input: $input) {
      client {
        name
        scopes
        redirectUris
        sessionHandoff
      }
    }
  }
`)

const RotateSecret = graphql(`
  mutation AdminRotateSecret($clientId: String!) {
    rotateClientSecret(clientId: $clientId) {
      clientSecret
    }
  }
`)

const SetDisabled = graphql(`
  mutation AdminSetClientDisabled($clientId: String!, $disabled: Boolean!) {
    setOauthClientDisabled(
      input: { pClientId: $clientId, pDisabled: $disabled }
    ) {
      result {
        disabled
      }
    }
  }
`)

const DeleteClient = graphql(`
  mutation AdminDeleteClient($clientId: String!) {
    deleteOauthClient(input: { pClientId: $clientId }) {
      result
    }
  }
`)

const ListClients = graphql(`
  query AdminListClients {
    managedOauthClients(first: 100) {
      nodes {
        clientId
        kind
      }
    }
  }
`)

let adminHeaders: Headers
let adminId: string

beforeAll(async () => {
  const admin = await createTestUser(`${uniqueId('admin')}@example.com`)
  await setUserRole(admin.id, 'admin')
  adminId = admin.id
  adminHeaders = (await loginTestUser(admin.id)).headers
})

async function clientAudit(clientId: string) {
  const { rows } = await getAuthPool().query<{
    action: string
    user_id: string | null
  }>(
    `select al.action, al.user_id
     from app_public.audit_log al
     join app_public.audit_admin_detail d on d.audit_id = al.id
     where d.target_client_id = $1
     order by al.created_at, al.id`,
    [clientId],
  )
  return rows
}

async function tokenStatus(clientId: string, clientSecret: string) {
  const response = await requestClientToken(
    getTestApp(),
    { clientId, clientSecret },
    { grant_type: 'client_credentials', scope: 'publish:read' },
  )
  return response.status
}

describe('OAuth client administration', () => {
  test('creates a machine client whose secret works exactly as returned', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: {
          kind: 'machine',
          name: 'Deploy hook',
          scopes: ['publish:read'],
        },
      },
    )
    expect(result.errors).toBeUndefined()
    const payload = result.data?.createOauthClient
    expect(payload?.client).toMatchObject({
      name: 'Deploy hook',
      kind: 'machine',
      scopes: ['publish:read'],
      hasSecret: true,
      disabled: false,
    })
    expect(
      await tokenStatus(payload!.client!.clientId, payload!.clientSecret!),
    ).toBe(200)

    const listed = await runAuthenticatedGraphQLQuery(
      ListClients,
      adminHeaders,
      {},
    )
    expect(listed.data?.managedOauthClients?.nodes).toContainEqual({
      clientId: payload!.client!.clientId,
      kind: 'machine',
    })
  })

  test('rotating invalidates the old secret', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: {
          kind: 'machine',
          clientId: uniqueId('rotate'),
          scopes: ['publish:read'],
        },
      },
    )
    const { clientId } = created.data!.createOauthClient!.client!
    const oldSecret = created.data!.createOauthClient!.clientSecret

    const rotated = await runAuthenticatedGraphQLQuery(
      RotateSecret,
      adminHeaders,
      { clientId },
    )
    const newSecret = rotated.data!.rotateClientSecret!.clientSecret
    expect(newSecret).not.toBe(oldSecret)
    expect(await tokenStatus(clientId, oldSecret!)).not.toBe(200)
    expect(await tokenStatus(clientId, newSecret!)).toBe(200)

    // The writes run on the auth pool, which carries no session of its own.
    expect(await clientAudit(clientId)).toEqual([
      { action: 'OAUTH_CLIENT_CREATED', user_id: adminId },
      { action: 'OAUTH_CLIENT_SECRET_ROTATED', user_id: adminId },
    ])
  })

  test('disabling stops token issuance and deleting removes the client', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: {
          kind: 'machine',
          clientId: uniqueId('disable'),
          scopes: ['publish:read'],
        },
      },
    )
    const { clientId } = created.data!.createOauthClient!.client!
    const secret = created.data!.createOauthClient!.clientSecret

    const disabled = await runAuthenticatedGraphQLQuery(
      SetDisabled,
      adminHeaders,
      { clientId, disabled: true },
    )
    expect(disabled.data?.setOauthClientDisabled?.result?.disabled).toBe(true)
    expect(await tokenStatus(clientId, secret!)).not.toBe(200)

    const deleted = await runAuthenticatedGraphQLQuery(
      DeleteClient,
      adminHeaders,
      { clientId },
    )
    expect(deleted.data?.deleteOauthClient?.result).toBe(true)
  })

  test('creates an app client that signs users in but mints no machine token', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: {
          kind: 'app',
          name: 'Intranet',
          scopes: ['openid', 'profile', 'email'],
          redirectUris: ['https://intranet.example.com/callback'],
        },
      },
    )
    expect(result.errors).toBeUndefined()
    const payload = result.data?.createOauthClient
    expect(payload?.client).toMatchObject({
      kind: 'app',
      scopes: ['openid', 'profile', 'email'],
      redirectUris: ['https://intranet.example.com/callback'],
      tokenEndpointAuthMethod: 'client_secret_basic',
      hasSecret: true,
      sessionHandoff: null,
    })
    expect(
      await tokenStatus(payload!.client!.clientId, payload!.clientSecret!),
    ).not.toBe(200)
  })

  test('a public app client gets no secret', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: NATIVE_APP_INPUT,
      },
    )
    expect(result.data?.createOauthClient?.clientSecret).toBeNull()
    expect(result.data?.createOauthClient?.client).toMatchObject({
      kind: 'app',
      hasSecret: false,
      tokenEndpointAuthMethod: 'none',
    })
  })

  test('a native app client can hand off its session', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      { input: { ...NATIVE_APP_INPUT, sessionHandoff: true } },
    )
    expect(result.errors).toBeUndefined()
    expect(result.data?.createOauthClient?.client?.sessionHandoff).toBe(true)
  })

  test.each([
    {
      kind: 'app' as const,
      name: 'Web handoff',
      redirectUris: ['https://web.example.com/callback'],
    },
    { kind: 'machine' as const, name: 'Machine handoff' },
  ])(
    'refuses session handoff for a $kind client that is no native app',
    async (input) => {
      const result = await runAuthenticatedGraphQLQuery(
        CreateClient,
        adminHeaders,
        { input: { ...input, sessionHandoff: true } },
      )
      expect(invalidField(result)).toBe('sessionHandoff')
    },
  )

  test('editing switches session handoff of a native app client', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      { input: NATIVE_APP_INPUT },
    )
    const { clientId, sessionHandoff } =
      created.data!.createOauthClient!.client!
    expect(sessionHandoff).toBe(false)

    const switched = async (value: boolean) =>
      (
        await runAuthenticatedGraphQLQuery(UpdateClient, adminHeaders, {
          clientId,
          input: { sessionHandoff: value },
        })
      ).data?.updateOauthClient?.client?.sessionHandoff
    expect(await switched(true)).toBe(true)
    expect(await switched(false)).toBe(false)
  })

  test('refuses session handoff for a self-registered client', async () => {
    const clientId = await registerAgentClient(getTestApp(), [
      SCOPE_BY_PERMISSION.content_read,
    ])
    const result = await runAuthenticatedGraphQLQuery(
      UpdateClient,
      adminHeaders,
      { clientId, input: { sessionHandoff: true } },
    )
    expect(invalidField(result)).toBe('sessionHandoff')
  })

  test('refuses a redirect URI the sign-in endpoint would reject', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: {
          kind: 'app',
          name: 'Insecure',
          redirectUris: ['http://app.example.com/callback'],
        },
      },
    )
    expect(invalidField(result)).toBe('redirectUris')
  })

  test('refuses a JWKS URL the token endpoint would not fetch', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: {
          kind: 'machine',
          name: 'Untrusted keys',
          jwksUri: 'https://keys.example.com/jwks.json',
        },
      },
    )
    expect(invalidField(result)).toBe('jwksUri')
  })

  test('editing replaces the redirect URIs without touching the secret', async () => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateClient,
      adminHeaders,
      {
        input: {
          kind: 'app',
          clientId: uniqueId('edit'),
          name: 'Before',
          redirectUris: ['https://before.example.com/callback'],
        },
      },
    )
    const { clientId } = created.data!.createOauthClient!.client!

    const updated = await runAuthenticatedGraphQLQuery(
      UpdateClient,
      adminHeaders,
      {
        clientId,
        input: {
          name: 'After',
          redirectUris: ['https://after.example.com/callback'],
        },
      },
    )
    expect(updated.data?.updateOauthClient?.client).toMatchObject({
      name: 'After',
      redirectUris: ['https://after.example.com/callback'],
    })
  })

  test('members cannot list clients through the auth API while registration stays open', async () => {
    const member = await createTestUser(`${uniqueId('member')}@example.com`)
    const { headers } = await loginTestUser(member.id)
    const list = await getTestApp().request('/api/auth/oauth2/get-clients', {
      headers: { cookie: headers.get('cookie') ?? '' },
    })
    expect(list.status).toBe(401)

    const registration = await getTestApp().request(
      '/api/auth/oauth2/register',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client_name: 'agent',
          redirect_uris: ['http://localhost:6274/oauth/callback'],
          application_type: 'native',
          token_endpoint_auth_method: 'none',
        }),
      },
    )
    expect(registration.status).toBe(201)
  })
})
