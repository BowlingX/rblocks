import { createPageDocument } from '@rblocks/core/cms'
import { logger } from '@rblocks/core/logger'
import { defineComponent, field } from '@rblocks/core/schema'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
  vi,
} from 'vitest'
import { WebSocket as NodeWebSocket } from 'ws'
import * as Y from 'yjs'

import { MAX_AWARENESS_CLIENTS_PER_CONNECTION } from '#hocuspocus/awareness-limits.js'

import {
  blockableUnload,
  type CollabClient,
  docValue,
  openCollabClient,
  providerEvent,
  resetCollaboration,
  seedSymbolWithContent,
  seedVariantWithContent,
  untilConnectionsCount,
  untilDocumentsCount,
  untilPresence,
  untilServerDocValue,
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
  banAndRevalidate,
  startWsServer,
  upgradeOutcome,
  useFakeIntervals,
  type WsTestServer,
} from '../helpers/ws.js'

setup()

const testRegistry = {
  Text: defineComponent({
    type: 'Text',
    props: field.object({ body: field.string() }),
    defaultValues: () => ({ body: '' }),
  }),
}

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

  const seedRoom = async () => {
    const { docId, variantId } = await seedVariantWithContent({ id: userId })
    docIds.push(docId)
    return variantId
  }

  const join = (
    room: string,
    options: Partial<Parameters<typeof openCollabClient>[0]> = {},
  ) => openCollabClient({ port: server.port, cookie, room, ...options })

  const synced = (...clients: CollabClient[]) =>
    Promise.all(
      clients.map(({ provider }) => providerEvent(provider, 'synced')),
    )

  test('refuses a room whose name is not an existing document variant instead of syncing it empty', async () => {
    using printed = vi.spyOn(console, 'error')
    using logged = vi.spyOn(logger, 'info')
    const room = randomUUID()
    await using client = await openCollabClient({
      port: server.port,
      cookie,
      room,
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
    expect(printed).not.toHaveBeenCalled()
    expect(logged).toHaveBeenCalledWith(
      { variantId: room, component: 'collaboration' },
      expect.stringContaining('not found or not readable'),
    )
  })

  test('closes the room of a variant that was deleted while it was open', async () => {
    const room = await seedRoom()
    await using client = await join(room)
    await synced(client)
    await using owner = await openOwnerClient()
    await owner.client.query(
      `delete from app_public.document_variant where id = $1`,
      [room],
    )

    client.doc.getMap('structure').set('marker', 'edited')
    await untilServerDocValue(
      server.hocuspocus,
      room,
      'structure',
      'marker',
      'edited',
    )
    server.hocuspocus.flushPendingStores()

    await expect
      .poll(() => server.hocuspocus.getDocumentsCount(), { timeout: 10_000 })
      .toBe(0)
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

  test('stores what changed in a component while the server created its symbol', async () => {
    const page = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
    })
    const nodeId = page.addNode('root', 'Text', { body: 'Hello' })
    const prepared = page.prepareSymbolFromNode(nodeId)
    const { symbolId } = await seedSymbolWithContent(
      { id: userId },
      prepared.symbolDoc,
    )
    docIds.push(symbolId)
    page.setNodeField(nodeId, 'body', 'Changed meanwhile')
    page.commitPreparedSymbol(nodeId, prepared)

    const values = prepared.symbolDoc.getMap('values')
    const [copyId] = page.getSymbolPageDoc(symbolId)!.getChildren('root')
    {
      await using client = await join(symbolId, { doc: prepared.symbolDoc })
      await synced(client)
      await expect
        .poll(() =>
          server.hocuspocus.documents
            .get(symbolId)
            ?.getMap('values')
            .has(copyId!),
        )
        .toBe(true)
    }
    await resetCollaboration(server.hocuspocus)

    await using reader = await join(symbolId)
    await synced(reader)
    expect(reader.doc.getMap('values').toJSON()).toEqual(values.toJSON())
    expect(JSON.stringify(values.toJSON())).toContain('Changed meanwhile')
  })

  test('rejects the websocket upgrade without a session', async () => {
    expect(await upgradeOutcome(server.port, {})).toContain('401')
  })

  test('closes the socket on its periodic check once its user is banned', async () => {
    const revoked = await signedInUser('collab-revoked')
    useFakeIntervals()
    const socket = new NodeWebSocket(
      `ws://127.0.0.1:${server.port}/api/collaboration`,
      { headers: { cookie: revoked.headers.get('cookie') ?? '' } },
    )
    await once(socket, 'open')
    const closed = once(socket, 'close')
    await banAndRevalidate(revoked.userId)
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

  test('a client updating its presence many times introduces only its own client id', async () => {
    const room = await seedRoom()
    using warning = vi.spyOn(logger, 'warn')
    await using sender = await join(room)
    await using watcher = await join(room)
    await synced(sender, watcher)

    const moves = MAX_AWARENESS_CLIENTS_PER_CONNECTION * 2
    for (let cursor = 1; cursor <= moves; cursor++) {
      sender.provider.setAwarenessField('cursor', cursor)
    }
    await untilPresence(watcher, sender.doc.clientID, { cursor: moves })

    const seen = watcher.provider.awareness!.getStates()
    expect([...seen.keys()].toSorted()).toEqual(
      [sender.doc.clientID, watcher.doc.clientID].toSorted(),
    )
    expect(warning).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('Dropped awareness states'),
    )
  })

  test.each([
    ['leaves the room', (client: CollabClient) => client.provider.detach()],
    ['drops its socket', (client: CollabClient) => client.socket.disconnect()],
  ])(
    'withdraws the presence of a client whose rejoined connection %s',
    async (_ending, end) => {
      const room = await seedRoom()
      await using leaver = await join(room)
      await using watcher = await join(room)
      await synced(leaver, watcher)
      const { clientID } = leaver.doc
      leaver.provider.setAwarenessField('cursor', 1)
      await untilPresence(watcher, clientID, { cursor: 1 })

      leaver.provider.detach()
      await untilConnectionsCount(server.hocuspocus, room, 1)
      leaver.provider.attach()
      leaver.provider.setAwarenessField('cursor', 2)
      await untilPresence(watcher, clientID, { cursor: 2 })
      end(leaver)

      await expect
        .poll(() => watcher.provider.awareness!.getStates().has(clientID), {
          timeout: 5_000,
          interval: 5,
        })
        .toBe(false)
    },
  )

  test('keeps the presence of a client while its stale connection closes', async () => {
    const room = await seedRoom()
    await using stale = await join(room)
    await using watcher = await join(room)
    await synced(stale, watcher)
    const { clientID } = stale.doc
    stale.provider.setAwarenessField('cursor', 1)
    await untilPresence(watcher, clientID, { cursor: 1 })

    using _silenced = vi.spyOn(stale.provider, 'send').mockReturnValue()
    await using live = await join(room, {
      doc: stale.doc,
      awareness: stale.provider.awareness,
    })
    await synced(live)
    live.provider.setAwarenessField('cursor', 2)
    await untilPresence(watcher, clientID, { cursor: 2 })
    const removed: number[] = []
    watcher.provider.awareness!.on(
      'change',
      (change: { removed: number[] }) => {
        removed.push(...change.removed)
      },
    )

    stale.socket.disconnect()
    await untilConnectionsCount(server.hocuspocus, room, 2)
    live.provider.setAwarenessField('cursor', 3)
    await untilPresence(watcher, clientID, { cursor: 3 })

    expect(removed).not.toContain(clientID)
  })
})
