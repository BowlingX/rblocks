import {
  ACCESS_TOKEN_TYPE,
  ALL_OAUTH_SCOPES,
  SCOPE_BY_PERMISSION,
  TOKEN_EXCHANGE_GRANT,
} from '@rblocks/core/auth-actions'
import { decodeJwt } from 'jose'
import { afterEach, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { updateAuthSettings } from '#lib/auth-settings.js'
import { createResourceServerClient } from '#lib/oauth-clients/create-client.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'
import { SECOND_FACTOR_REQUIRED_MESSAGE } from '#pg/bearer-identity.js'

import { IsAuthenticatedDocument } from '../gql/graphql.js'
import {
  type DpopKey,
  dpopHeaders,
  dpopKey,
  tokenRequestProof,
} from '../helpers/dpop.js'
import {
  createTestOAuthClient,
  disableOAuthClient,
  fetchClientCredentialsToken,
  fetchDelegatedToken,
  requestClientToken,
} from '../helpers/oauth.js'
import {
  createTestUser,
  getAuthPool,
  getTestApp,
  loginTestUser,
  revokeConsent,
  runGraphQLQuery,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const MCP_RESOURCE = config.MCP_RESOURCES[0]!
const READ = SCOPE_BY_PERMISSION.content_read
const WRITE = SCOPE_BY_PERMISSION.content_write

interface Exchanger {
  clientId: string
  clientSecret: string
  key: DpopKey
}

async function resourceServer(subjectResources?: string[]): Promise<Exchanger> {
  const { clientId, clientSecret } = await createResourceServerClient(
    getAuthPool(),
    subjectResources ? { subjectResources } : {},
  )
  return { clientId, clientSecret, key: await dpopKey() }
}

async function delegatedSubject(scope = `${READ} ${WRITE}`) {
  const user = await createTestUser(`${uniqueId('exchange')}@example.com`)
  const { headers } = await loginTestUser(user.id)
  const token = await fetchDelegatedToken(getTestApp(), headers, {
    scope,
    resource: MCP_RESOURCE,
    grantableScopes: ALL_OAUTH_SCOPES,
  })
  return { userId: user.id, ...token }
}

async function machineSubject() {
  const client = await createTestOAuthClient({ scopes: [READ] })
  const { access_token: accessToken } = await fetchClientCredentialsToken(
    getTestApp(),
    client,
    { resource: MCP_RESOURCE },
  )
  return { clientId: client.clientId, accessToken }
}

async function exchange(
  exchanger: Pick<Exchanger, 'clientId' | 'clientSecret'> & {
    key?: DpopKey
  },
  subjectToken: string,
  params: Record<string, string> = {},
) {
  const response = await requestClientToken(
    getTestApp(),
    exchanger,
    {
      grant_type: TOKEN_EXCHANGE_GRANT,
      subject_token: subjectToken,
      subject_token_type: ACCESS_TOKEN_TYPE,
      resource: config.AUTH_AUDIENCE,
      ...params,
    },
    exchanger.key ? { dpop: await tokenRequestProof(exchanger.key) } : {},
  )
  const body = (await response.json()) as Record<string, string>
  return { status: response.status, body }
}

async function refusal(
  exchanger: Exchanger,
  subjectToken: string,
  params?: Record<string, string>,
) {
  const { status, body } = await exchange(exchanger, subjectToken, params)
  expect(status).toBe(400)
  return body['error']
}

describe('token exchange', () => {
  test('trades a delegated MCP token for a DPoP-bound backend token on the same user and agent', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    const { status, body } = await exchange(exchanger, subject.accessToken)
    expect(status).toBe(200)
    expect(body).toMatchObject({
      token_type: 'DPoP',
      issued_token_type: ACCESS_TOKEN_TYPE,
    })
    expect(body['refresh_token']).toBeUndefined()

    const claims = decodeJwt(body['access_token']!)
    expect(claims).toMatchObject({
      sub: subject.userId,
      azp: subject.clientId,
      aud: config.AUTH_AUDIENCE,
      act: { sub: exchanger.clientId },
      cnf: { jkt: exchanger.key.jkt },
      scope: `${READ} ${WRITE}`,
    })

    const { data } = await runGraphQLQuery({
      query: IsAuthenticatedDocument,
      headers: await dpopHeaders(exchanger.key, body['access_token']!, {
        htm: 'POST',
        htu: 'http://localhost/api/graphql',
      }),
    })
    expect(data?.isAuthenticated).toBe(true)
  })

  test('trades a machine token, keeping the machine client as subject', async () => {
    const exchanger = await resourceServer([MCP_RESOURCE])
    const subject = await machineSubject()
    const { status, body } = await exchange(exchanger, subject.accessToken)
    expect(status).toBe(200)
    expect(decodeJwt(body['access_token']!)).toMatchObject({
      sub: subject.clientId,
      azp: subject.clientId,
      act: { sub: exchanger.clientId },
    })
  })

  test('narrows to a requested subset of the scopes', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    const { body } = await exchange(exchanger, subject.accessToken, {
      scope: READ,
    })
    expect(body['scope']).toBe(READ)
  })

  test('refuses scopes the subject token does not grant', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject(READ)
    expect(
      await refusal(exchanger, subject.accessToken, {
        scope: `${READ} ${WRITE}`,
      }),
    ).toBe('invalid_scope')
  })

  test('is advertised in the authorization server metadata', async () => {
    const response = await getTestApp().request(
      '/.well-known/oauth-authorization-server/api/auth',
    )
    const metadata = (await response.json()) as {
      grant_types_supported: string[]
    }
    expect(metadata.grant_types_supported).toContain(TOKEN_EXCHANGE_GRANT)
  })
})

describe('token exchange refuses', () => {
  test('a client that is not a resource server', async () => {
    const machine = await createTestOAuthClient()
    const subject = await delegatedSubject()
    expect(
      await refusal({ ...machine, key: await dpopKey() }, subject.accessToken),
    ).toBe('unauthorized_client')
  })

  test('a self-registered client holding the grant', async () => {
    const response = await getTestApp().request('/api/auth/oauth2/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: uniqueId('rogue'),
        grant_types: [TOKEN_EXCHANGE_GRANT],
        token_endpoint_auth_method: 'client_secret_basic',
      }),
    })
    const registered = (await response.json()) as Record<string, string>
    const subject = await delegatedSubject()
    expect(
      await refusal(
        {
          clientId: registered['client_id']!,
          clientSecret: registered['client_secret']!,
          key: await dpopKey(),
        },
        subject.accessToken,
      ),
    ).toBe('unauthorized_client')
  })

  test('a request without a DPoP proof', async () => {
    const { key: _key, ...exchanger } = await resourceServer()
    const subject = await delegatedSubject()
    const { body } = await exchange(exchanger, subject.accessToken)
    expect(body['error']).toBe('invalid_dpop_proof')
  })

  test('a subject token issued for another resource', async () => {
    const exchanger = await resourceServer()
    const client = await createTestOAuthClient()
    const { access_token: backendToken } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )
    expect(await refusal(exchanger, backendToken)).toBe('invalid_grant')
  })

  test('an exchanged token', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    const { body } = await exchange(exchanger, subject.accessToken)
    expect(await refusal(exchanger, body['access_token']!)).toBe(
      'invalid_grant',
    )
  })

  test('a token whose grant the user revoked', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    await revokeConsent(subject.userId, subject.clientId)
    expect(await refusal(exchanger, subject.accessToken)).toBe('invalid_grant')
  })

  test('a token of a banned user', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    await getAuthPool().query(`update "user" set banned = true where id = $1`, [
      subject.userId,
    ])
    expect(await refusal(exchanger, subject.accessToken)).toBe('invalid_grant')
  })

  test('a token of a disabled agent', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    await disableOAuthClient(subject.clientId)
    expect(await refusal(exchanger, subject.accessToken)).toBe('invalid_grant')
  })

  test('another target or an actor token', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    expect(
      await refusal(exchanger, subject.accessToken, { resource: MCP_RESOURCE }),
    ).toBe('invalid_target')
    expect(
      await refusal(exchanger, subject.accessToken, { actor_token: 'x' }),
    ).toBe('invalid_request')
  })
})

describe('token exchange with a required second factor', () => {
  afterEach(async () => {
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: false })
  })

  test('names the missing factor until the user enrols one', async () => {
    const exchanger = await resourceServer()
    const subject = await delegatedSubject()
    await updateAuthSettings(getAuthPool(), { secondFactorRequired: true })

    expect(await exchange(exchanger, subject.accessToken)).toMatchObject({
      status: 400,
      body: {
        error: 'insufficient_user_authentication',
        error_description: SECOND_FACTOR_REQUIRED_MESSAGE,
      },
    })

    await getAuthPool().query(
      `update "user" set "twoFactorEnabled" = true where id = $1`,
      [subject.userId],
    )
    expect((await exchange(exchanger, subject.accessToken)).status).toBe(200)
  })
})

describe('resource server clients', () => {
  test('are listed as their own kind and only take a new name', async () => {
    const exchanger = await resourceServer()
    const { rows } = await getDbPool().query<{ kind: string }>(
      `select app_private.oauth_client_kind(metadata, "grantTypes") as kind
         from app_auth."oauthClient" where "clientId" = $1`,
      [exchanger.clientId],
    )
    expect(rows[0]?.kind).toBe('resource_server')
    await expect(
      updateOauthClient(getAuthPool(), exchanger.clientId, { scopes: [READ] }),
    ).rejects.toThrow('only takes a new name')
  })

  test('need a configured MCP resource', async () => {
    await expect(
      createResourceServerClient(getAuthPool(), {
        subjectResources: ['https://elsewhere.example.com/mcp'],
      }),
    ).rejects.toThrow('configured MCP resources')
  })
})
