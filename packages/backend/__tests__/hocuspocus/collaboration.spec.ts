import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { WebSocket as NodeWebSocket } from 'ws'
import * as Y from 'yjs'

import {
  blockableUnload,
  docValue,
  openCollabClient,
  providerEvent,
  resetCollaboration,
  seedSymbolWithContent,
  seedVariantWithContent,
  untilDocumentsCount,
  withCollabExtension,
} from '../helpers/collab.js'
import { openOwnerClient } from '../helpers/pg-session.js'
import {
  createTestUser,
  loginTestUser,
  setup,
  signedInUser,
} from '../helpers/utils.js'
import {
  revokeSessionsAndRevalidate,
  startWsServer,
  upgradeOutcome,
  useFakeIntervals,
  type WsTestServer,
} from '../helpers/ws.js'

setup()

describe('collaboration rooms', () => {
  let server: WsTestServer
  let cookie: string
  let userId: string
  const docIds: string[] = []

  beforeAll(async () => {
    server = await startWsServer()
    const user = await createTestUser('collab-rooms@test.com')
    userId = user.id
    const login = await loginTestUser(user.id)
    const sessionCookie = login.headers.get('cookie')
    if (!sessionCookie) throw new Error('login did not return cookie')
    cookie = sessionCookie
  })

  afterAll(async () => {
    await using owner = await openOwnerClient()
    if (docIds.length > 0) {
      await owner.client.query(
        `delete from app_public.symbol_tree where document_id = any($1)`,
        [docIds],
      )
      await owner.client.query(
        `delete from app_public.document where id = any($1)`,
        [docIds],
      )
    }
    await owner.client.query(`delete from app_auth."user" where id = $1`, [
      userId,
    ])
    await server[Symbol.asyncDispose]()
  }, 30_000)

  afterEach(async () => {
    await resetCollaboration(server.hocuspocus)
  })

  test('refuses a room whose name is not an existing document variant instead of syncing it empty', async () => {
    await using client = await openCollabClient({
      port: server.port,
      cookie,
      room: randomUUID(),
    })

    const outcome = await Promise.race([
      providerEvent(client.provider, 'synced').then(
        () => 'synced-empty',
        () => 'timeout-synced',
      ),
      providerEvent(client.provider, 'close').then(
        () => 'refused',
        () => 'timeout-close',
      ),
      providerEvent(client.provider, 'authenticationFailed').then(
        () => 'refused',
        () => 'timeout-auth',
      ),
    ])

    expect(outcome).toBe('refused')
    await untilDocumentsCount(server.hocuspocus, 0)
  })

  test('serves a freshly created symbol room with its seeded content', async () => {
    const { symbolId } = await seedSymbolWithContent({ id: userId })
    docIds.push(symbolId)

    await using client = await openCollabClient({
      port: server.port,
      cookie,
      room: symbolId,
    })

    await providerEvent(client.provider, 'synced')
    expect(client.doc.getMap('structure').get('marker')).toBe('symbol-seeded')
  })

  test('rejects the websocket upgrade without a session', async () => {
    expect(await upgradeOutcome(server.port, {})).toContain('401')
  })

  test('closes the socket once its session is revoked', async () => {
    const revoked = await signedInUser('collab-revoked')
    useFakeIntervals()
    const socket = new NodeWebSocket(
      `ws://127.0.0.1:${server.port}/api/collaboration`,
      { headers: { cookie: revoked.headers.get('cookie') ?? '' } },
    )
    await once(socket, 'open')
    const closed = once(socket, 'close')
    await revokeSessionsAndRevalidate(revoked.userId)
    expect((await closed)[0]).toBe(4403)
  })

  test('serves full seeded content to a client attaching while the last-detach unload is parked', async () => {
    const { docId, variantId } = await seedVariantWithContent({ id: userId })
    docIds.push(docId)

    const gate = blockableUnload()
    using _extension = withCollabExtension(server.hocuspocus, gate.extension)
    try {
      await using a = await openCollabClient({
        port: server.port,
        cookie,
        room: variantId,
      })
      await providerEvent(a.provider, 'synced')
      expect(a.doc.getMap('structure').get('marker')).toBe('seeded')

      a.provider.detach()
      expect(await gate.entered).toBe(variantId)

      await using b = await openCollabClient({
        port: server.port,
        cookie,
        room: variantId,
      })
      await providerEvent(b.provider, 'synced')
      expect(b.doc.getMap('structure').get('marker')).toBe('seeded')

      gate.release()

      const writerDoc = new Y.Doc()
      await using writer = await openCollabClient({
        port: server.port,
        cookie,
        room: variantId,
        doc: writerDoc,
      })
      await providerEvent(writer.provider, 'synced')
      const seen = docValue(b.doc, 'structure', 'marker2')
      writerDoc.getMap('structure').set('marker2', 'later')
      expect(await seen).toBe('later')
    } finally {
      gate.release()
    }
  })
})
