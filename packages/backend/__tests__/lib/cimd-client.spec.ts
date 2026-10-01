import { createHash, randomBytes } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { createAuth } from '#lib/auth.js'

import { getAuthPool, setup, uniqueId } from '../helpers/utils.js'

setup()

const CLIENT_ORIGIN = 'https://cimd-client.example'

function metadataDocument(clientId: string) {
  return {
    client_id: clientId,
    client_name: 'CIMD Test Client',
    client_uri: CLIENT_ORIGIN,
    redirect_uris: [`${CLIENT_ORIGIN}/callback`],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  }
}

function cannedTransport(documents: Map<string, unknown>) {
  return (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString()
    const document = documents.get(url)
    if (!document) return Promise.resolve(new Response(null, { status: 404 }))
    return Promise.resolve(
      new Response(JSON.stringify(document), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
  }
}

describe('client id metadata documents', () => {
  let clientId: string
  let auth: ReturnType<typeof createAuth>

  beforeAll(() => {
    clientId = `${CLIENT_ORIGIN}/${uniqueId('metadata')}`
    auth = createAuth(getAuthPool(), {
      clientMetadataFetch: cannedTransport(
        new Map([[clientId, metadataDocument(clientId)]]),
      ),
    })
  })

  test('advertises support in the authorization server metadata', async () => {
    const metadata = await auth.api.getOAuthServerConfig!({})
    expect(metadata).toMatchObject({
      client_id_metadata_document_supported: true,
    })
    expect(metadata.token_endpoint_auth_methods_supported).toContain('none')
  })

  test('resolves a client_id URL into a discovery-owned client', async () => {
    const verifier = randomBytes(32).toString('base64url')
    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${CLIENT_ORIGIN}/callback`,
      response_type: 'code',
      scope: 'content:read',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    })
    await auth.handler(
      new Request(`${config.AUTH_AUDIENCE}/api/auth/oauth2/authorize?${query}`),
    )

    const { rows } = await getAuthPool().query<{
      clientDiscoveryId: string | null
      name: string | null
    }>(
      `select "clientDiscoveryId", name from app_auth."oauthClient" where "clientId" = $1`,
      [clientId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.clientDiscoveryId).toBe('cimd')
    expect(rows[0]?.name).toBe('CIMD Test Client')
  })

  test('drops identity scopes from a first authorize instead of refusing it', async () => {
    const fresh = `${CLIENT_ORIGIN}/${uniqueId('identity')}`
    const resolving = createAuth(getAuthPool(), {
      clientMetadataFetch: cannedTransport(
        new Map([[fresh, metadataDocument(fresh)]]),
      ),
    })
    const verifier = randomBytes(32).toString('base64url')
    const query = new URLSearchParams({
      client_id: fresh,
      redirect_uri: `${CLIENT_ORIGIN}/callback`,
      response_type: 'code',
      scope: 'openid profile email content:read offline_access',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    })
    const response = await resolving.handler(
      new Request(`${config.AUTH_AUDIENCE}/api/auth/oauth2/authorize?${query}`),
    )

    const location = new URL(response.headers.get('location')!)
    expect(location.searchParams.get('error')).toBeNull()
    expect(location.searchParams.get('scope')).toBe(
      'content:read offline_access',
    )
  })

  test('does not let a document forge the provisioned purge exemption', async () => {
    const forging = `${CLIENT_ORIGIN}/${uniqueId('forged')}`
    const forged = createAuth(getAuthPool(), {
      clientMetadataFetch: cannedTransport(
        new Map([
          [
            forging,
            {
              ...metadataDocument(forging),
              metadata: { provisioned: true },
            },
          ],
        ]),
      ),
    })
    const query = new URLSearchParams({
      client_id: forging,
      redirect_uri: `${CLIENT_ORIGIN}/callback`,
      response_type: 'code',
      scope: 'content:read',
    })
    await forged.handler(
      new Request(`${config.AUTH_AUDIENCE}/api/auth/oauth2/authorize?${query}`),
    )

    const { rows } = await getAuthPool().query<{ metadata: unknown }>(
      `select metadata from app_auth."oauthClient" where "clientId" = $1`,
      [forging],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.metadata).not.toMatchObject({ provisioned: true })
  })

  test('refuses a client_id URL whose document is missing', async () => {
    const missing = `${CLIENT_ORIGIN}/${uniqueId('absent')}`
    const query = new URLSearchParams({
      client_id: missing,
      redirect_uri: `${CLIENT_ORIGIN}/callback`,
      response_type: 'code',
      scope: 'content:read',
    })
    const response = await auth.handler(
      new Request(`${config.AUTH_AUDIENCE}/api/auth/oauth2/authorize?${query}`),
    )
    expect(
      response.headers.get('location') ?? (await response.text()),
    ).toContain('invalid_client')

    const { rows } = await getAuthPool().query(
      `select 1 from app_auth."oauthClient" where "clientId" = $1`,
      [missing],
    )
    expect(rows).toHaveLength(0)
  })
})
