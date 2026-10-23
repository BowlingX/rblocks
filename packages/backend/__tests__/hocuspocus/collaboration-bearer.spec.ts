import {
  ALL_OAUTH_SCOPES,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { makeYDoc } from '@rblocks/core/yjs'
import { once } from 'node:events'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { WebSocket as NodeWebSocket } from 'ws'
import * as Y from 'yjs'

import { config } from '#config.js'
import { PUBLISH_CLIENT_SCOPES } from '#lib/oauth-scopes.js'

import {
  docValue,
  openCollabClient,
  providerEvent,
  resetCollaboration,
  seedVariantWithContent,
  serverDocValue,
  untilServerDocValue,
} from '../helpers/collab.js'
import {
  bearerHeaders,
  createTestOAuthClient,
  disableOAuthClient,
  fetchClientCredentialsToken,
  fetchDelegatedToken,
} from '../helpers/oauth.js'
import { openOwnerClient } from '../helpers/pg-session.js'
import {
  createTestUser,
  getTestApp,
  loginTestUser,
  revokeConsent,
  setup,
  setUserRole,
} from '../helpers/utils.js'
import {
  startWsServer,
  untilRevalidating,
  upgradeOutcome,
  useFakeIntervals,
  type WsTestServer,
} from '../helpers/ws.js'

setup()

const MCP_RESOURCE = config.MCP_RESOURCES[0]!

async function delegated(userId: string, scope: string) {
  const { headers } = await loginTestUser(userId)
  return await fetchDelegatedToken(getTestApp(), headers, {
    scope,
    resource: config.AUTH_AUDIENCE,
    grantableScopes: ALL_OAUTH_SCOPES,
  })
}

async function machineToken(scopes: string[], resource = config.AUTH_AUDIENCE) {
  const client = await createTestOAuthClient({ scopes })
  const { access_token: token } = await fetchClientCredentialsToken(
    getTestApp(),
    client,
    { resource },
  )
  return { clientId: client.clientId, token }
}

async function readVariantData(variantId: string): Promise<Buffer> {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{ data: Buffer }>(
    `select data from app_public.document_variant where id = $1`,
    [variantId],
  )
  return rows[0]!.data
}

function markerOf(data: Buffer, key: string): unknown {
  using doc = makeYDoc()
  Y.applyUpdate(doc, new Uint8Array(data))
  return doc.getMap('structure').get(key)
}

describe('collaboration bearer auth', () => {
  let server: WsTestServer
  let writerId: string
  let readerId: string
  const docIds: string[] = []

  beforeAll(async () => {
    server = await startWsServer()
    const writer = await createTestUser('collab-bearer-writer@test.com')
    writerId = writer.id
    const reader = await createTestUser('collab-bearer-reader@test.com')
    readerId = reader.id
    await setUserRole(readerId, 'user')
  })

  afterAll(async () => {
    await using owner = await openOwnerClient()
    if (docIds.length > 0) {
      await owner.client.query(
        `delete from app_public.document where id = any($1)`,
        [docIds],
      )
    }
    await owner.client.query(`delete from app_auth."user" where id = any($1)`, [
      [writerId, readerId],
    ])
    await server[Symbol.asyncDispose]()
  }, 30_000)

  afterEach(async () => {
    await resetCollaboration(server.hocuspocus)
  })

  test('a delegated bearer token opens a room and its write persists', async () => {
    const { variantId, docId } = await seedVariantWithContent({ id: writerId })
    docIds.push(docId)
    const { accessToken } = await delegated(
      writerId,
      `${SCOPE_BY_PERMISSION.content_read} ${SCOPE_BY_PERMISSION.content_write}`,
    )

    await using client = await openCollabClient({
      port: server.port,
      headers: bearerHeaders(accessToken),
      room: variantId,
    })
    await providerEvent(client.provider, 'synced')
    expect(client.provider.authorizedScope).toBe('read-write')
    expect(await docValue(client.doc, 'structure', 'marker')).toBe('seeded')

    client.doc.getMap('structure').set('bearer', 'wrote')
    await untilServerDocValue(
      server.hocuspocus,
      variantId,
      'structure',
      'bearer',
      'wrote',
    )
    await resetCollaboration(server.hocuspocus)

    expect(markerOf(await readVariantData(variantId), 'bearer')).toBe('wrote')
  })

  test('closes a bearer socket as soon as the user revokes the app, before the next check', async () => {
    const { clientId, accessToken } = await delegated(
      writerId,
      SCOPE_BY_PERMISSION.content_read,
    )
    useFakeIntervals()
    const socket = new NodeWebSocket(
      `ws://127.0.0.1:${server.port}/api/collaboration`,
      { headers: bearerHeaders(accessToken) },
    )
    await once(socket, 'open')
    const closed = once(socket, 'close')
    await untilRevalidating()

    await revokeConsent(writerId, clientId)

    expect((await closed)[0]).toBe(4403)
  })

  test('a read-scoped token connects read-only and its write never persists', async () => {
    const { variantId, docId } = await seedVariantWithContent({ id: writerId })
    docIds.push(docId)
    const { accessToken } = await delegated(
      readerId,
      SCOPE_BY_PERMISSION.content_read,
    )

    await using client = await openCollabClient({
      port: server.port,
      headers: bearerHeaders(accessToken),
      room: variantId,
    })
    await providerEvent(client.provider, 'synced')
    expect(client.provider.authorizedScope).toBe('readonly')

    client.doc.getMap('structure').set('reader', 'attempted')

    // The server drops the update silently, so absence alone proves nothing.
    // The sentinel write is the barrier: once it lands, the reader's update
    // has demonstrably been processed and discarded, in a room proven writable.
    const writer = await delegated(
      writerId,
      `${SCOPE_BY_PERMISSION.content_read} ${SCOPE_BY_PERMISSION.content_write}`,
    )
    await using sentinel = await openCollabClient({
      port: server.port,
      headers: bearerHeaders(writer.accessToken),
      room: variantId,
    })
    await providerEvent(sentinel.provider, 'synced')
    sentinel.doc.getMap('structure').set('sentinel', 'landed')
    await untilServerDocValue(
      server.hocuspocus,
      variantId,
      'structure',
      'sentinel',
      'landed',
    )

    expect(
      serverDocValue(server.hocuspocus, variantId, 'structure', 'reader'),
    ).toBeUndefined()
    await resetCollaboration(server.hocuspocus)

    expect(markerOf(await readVariantData(variantId), 'reader')).toBeUndefined()
    expect(markerOf(await readVariantData(variantId), 'sentinel')).toBe(
      'landed',
    )
  })

  test('refuses a token that cannot read content, before any room streams', async () => {
    // A room hands over the whole draft on sync, and if another editor already
    // holds it open no RLS query runs at all — read access can't rely on the DB.
    const { accessToken } = await delegated(readerId, 'asset:read')
    expect(
      await upgradeOutcome(server.port, bearerHeaders(accessToken)),
    ).toContain('401')
  })

  test('a machine client granted content:write edits the room', async () => {
    const { variantId, docId } = await seedVariantWithContent({ id: writerId })
    docIds.push(docId)
    const { token } = await machineToken([
      SCOPE_BY_PERMISSION.content_read,
      SCOPE_BY_PERMISSION.content_write,
    ])

    await using client = await openCollabClient({
      port: server.port,
      headers: bearerHeaders(token),
      room: variantId,
    })
    await providerEvent(client.provider, 'synced')
    expect(client.provider.authorizedScope).toBe('read-write')

    client.doc.getMap('structure').set('machine', 'wrote')
    await untilServerDocValue(
      server.hocuspocus,
      variantId,
      'structure',
      'machine',
      'wrote',
    )
    await resetCollaboration(server.hocuspocus)

    expect(markerOf(await readVariantData(variantId), 'machine')).toBe('wrote')
  })

  test('a machine client without content:write connects read-only', async () => {
    const { variantId, docId } = await seedVariantWithContent({ id: writerId })
    docIds.push(docId)
    const { token } = await machineToken([SCOPE_BY_PERMISSION.content_read])

    await using client = await openCollabClient({
      port: server.port,
      headers: bearerHeaders(token),
      room: variantId,
    })
    await providerEvent(client.provider, 'synced')
    expect(client.provider.authorizedScope).toBe('readonly')
  })

  test('refuses a machine client that reads published content only, or was disabled', async () => {
    const published = await machineToken(PUBLISH_CLIENT_SCOPES)
    const disabled = await machineToken([SCOPE_BY_PERMISSION.content_read])
    await disableOAuthClient(disabled.clientId)

    expect(
      await upgradeOutcome(server.port, bearerHeaders(published.token)),
    ).toContain('401')
    expect(
      await upgradeOutcome(server.port, bearerHeaders(disabled.token)),
    ).toContain('401')
  })

  test('refuses a token minted for an MCP endpoint', async () => {
    const { token } = await machineToken(
      [SCOPE_BY_PERMISSION.content_read],
      MCP_RESOURCE,
    )
    expect(await upgradeOutcome(server.port, bearerHeaders(token))).toContain(
      '401',
    )
  })

  test('a rejected bearer does not fall back to a session cookie sent alongside it', async () => {
    const client = await createTestOAuthClient({
      scopes: PUBLISH_CLIENT_SCOPES,
    })
    const { access_token: token } = await fetchClientCredentialsToken(
      getTestApp(),
      client,
    )
    const { headers } = await loginTestUser(writerId)
    const cookie = headers.get('cookie')
    if (!cookie) throw new Error('login did not return cookie')

    // The cookie alone would authenticate, so this proves the bearer is treated
    // as the credential rather than as an optional upgrade over the cookie.
    expect(await upgradeOutcome(server.port, { cookie })).toBe('open')
    expect(
      await upgradeOutcome(server.port, { cookie, ...bearerHeaders(token) }),
    ).toContain('401')
  })

  test('rejects the upgrade for a malformed bearer token', async () => {
    expect(
      await upgradeOutcome(server.port, bearerHeaders('not-a-jwt')),
    ).toContain('401')
  })

  test('refuses a cookie upgrade from an untrusted origin', async () => {
    const { headers } = await loginTestUser(writerId)
    const cookie = headers.get('cookie')
    if (!cookie) throw new Error('login did not return cookie')
    expect(
      await upgradeOutcome(server.port, {
        cookie,
        origin: 'https://evil.example',
      }),
    ).toContain('403')
  })

  test('still rejects the upgrade with no credential at all', async () => {
    expect(await upgradeOutcome(server.port, {})).toContain('401')
  })
})
