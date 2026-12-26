import type { Extension } from '@hocuspocus/server'

import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider'
import { randomUUID } from 'node:crypto'
import { expect } from 'vitest'
import { WebSocket as NodeWebSocket } from 'ws'
import * as Y from 'yjs'

import type { Collaboration } from '#hocuspocus/instance.js'

import { becomeUser, openTestClient } from './pg-session.js'
import { createDocumentWithContent } from './tree.js'
import { type NodeWebSocketCtor, wrapWithHeaders } from './ws.js'

const EVENT_DEADLINE_MS = 10_000

export interface CollabClient extends AsyncDisposable {
  socket: HocuspocusProviderWebsocket
  provider: HocuspocusProvider
  doc: Y.Doc
}

export async function openCollabClient(opts: {
  port: number
  /** Session-cookie credential. Mutually exclusive with `headers` in practice. */
  cookie?: string
  /** Arbitrary upgrade headers, e.g. `{ Authorization: 'Bearer …' }`. */
  headers?: Record<string, string>
  room: string
  doc?: Y.Doc
  /** Shares presence with another client of the same `doc`, as a client and its own stale connection do. */
  awareness?: HocuspocusProvider['awareness']
}): Promise<CollabClient> {
  const doc = opts.doc ?? new Y.Doc()
  const socket = new HocuspocusProviderWebsocket({
    url: `ws://127.0.0.1:${opts.port}/api/collaboration`,
    WebSocketPolyfill: wrapWithHeaders(
      NodeWebSocket as unknown as NodeWebSocketCtor,
      {
        ...(opts.cookie ? { cookie: opts.cookie } : {}),
        ...opts.headers,
      },
    ) as never,
  })
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: opts.room,
    document: doc,
    awareness: opts.awareness,
    sessionAwareness: false,
  })
  provider.attach()
  return {
    socket,
    provider,
    doc,
    async [Symbol.asyncDispose]() {
      provider.destroy()
      socket.destroy()
    },
  }
}

export function providerEvent(
  provider: HocuspocusProvider,
  event: string,
  deadlineMs = EVENT_DEADLINE_MS,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const emitter = provider as unknown as {
      on(name: string, fn: (payload: unknown) => void): void
      off(name: string, fn: (payload: unknown) => void): void
    }
    const timer = setTimeout(() => {
      emitter.off(event, handler)
      reject(new Error(`timeout waiting for provider "${event}"`))
    }, deadlineMs)
    timer.unref()
    const handler = (payload: unknown) => {
      clearTimeout(timer)
      emitter.off(event, handler)
      resolve(payload)
    }
    emitter.on(event, handler)
  })
}

export function docValue<T = unknown>(
  doc: Y.Doc,
  mapName: string,
  key: string,
  deadlineMs = EVENT_DEADLINE_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const map = doc.getMap(mapName)
    const timer = setTimeout(() => {
      map.unobserve(check)
      reject(new Error(`timeout waiting for ${mapName}.${key}`))
    }, deadlineMs)
    timer.unref()
    const check = () => {
      const value = map.get(key)
      if (value === undefined) return
      clearTimeout(timer)
      map.unobserve(check)
      resolve(value as T)
    }
    map.observe(check)
    check()
  })
}

export function withCollabExtension(
  hocuspocus: Collaboration,
  extension: Extension,
): Disposable {
  hocuspocus.configuration.extensions.push(extension)
  return {
    [Symbol.dispose]() {
      const index = hocuspocus.configuration.extensions.indexOf(extension)
      if (index >= 0) hocuspocus.configuration.extensions.splice(index, 1)
    },
  }
}

export function blockableUnload() {
  const { promise: gate, resolve: release } = Promise.withResolvers<void>()
  const { promise: entered, resolve: enter } = Promise.withResolvers<string>()
  const extension: Extension = {
    async beforeUnloadDocument({ documentName }) {
      enter(documentName)
      await gate
    },
  }
  return { extension, entered, release }
}

export async function untilDocumentsCount(
  hocuspocus: Collaboration,
  expected: number,
) {
  await expect
    .poll(() => hocuspocus.getDocumentsCount(), { timeout: EVENT_DEADLINE_MS })
    .toBe(expected)
}

export async function untilConnectionsCount(
  hocuspocus: Collaboration,
  room: string,
  expected: number,
) {
  await expect
    .poll(() => hocuspocus.documents.get(room)?.getConnectionsCount(), {
      timeout: EVENT_DEADLINE_MS,
      interval: 5,
    })
    .toBe(expected)
}

/** Resolves once `watcher` sees the presence of `clientId` matching `state`. */
export async function untilPresence(
  watcher: CollabClient,
  clientId: number,
  state: Record<string, unknown>,
) {
  await expect
    .poll(() => watcher.provider.awareness?.getStates().get(clientId), {
      timeout: EVENT_DEADLINE_MS,
      interval: 5,
    })
    .toMatchObject(state)
}

export async function resetCollaboration(hocuspocus: Collaboration) {
  hocuspocus.closeConnections()
  await untilDocumentsCount(hocuspocus, 0)
}

/**
 * Waits for a client update to reach the server's in-memory document. Closing
 * connections only flushes what the server already holds, so asserting
 * persistence without this races the update across the wire.
 */
export async function untilServerDocValue(
  hocuspocus: Collaboration,
  room: string,
  mapName: string,
  key: string,
  expected: unknown,
) {
  await expect
    .poll(() => serverDocValue(hocuspocus, room, mapName, key), {
      timeout: EVENT_DEADLINE_MS,
    })
    .toBe(expected)
}

export function serverDocValue(
  hocuspocus: Collaboration,
  room: string,
  mapName: string,
  key: string,
) {
  return hocuspocus.documents.get(room)?.getMap(mapName).get(key)
}

export async function seedVariantWithContent(user: {
  id: string
}): Promise<{ docId: string; variantId: string }> {
  await using handle = await openTestClient()
  await handle.client.query('begin')
  await becomeUser(handle.client, user.id, 'collab@test.com', 'Collab', 'user')
  const ydoc = new Y.Doc()
  ydoc.getMap('structure').set('marker', 'seeded')
  const docId = await createDocumentWithContent(
    handle.client,
    Buffer.from(Y.encodeStateAsUpdate(ydoc)),
  )
  const { rows } = await handle.client.query<{ id: string }>(
    `select app_private.baseline_variant_id($1) as id`,
    [docId],
  )
  await handle.client.query('commit')
  return { docId, variantId: rows[0]!.id }
}

function markedDoc() {
  const ydoc = new Y.Doc({ guid: randomUUID() })
  ydoc.getMap('structure').set('marker', 'symbol-seeded')
  return ydoc
}

export async function seedSymbolWithContent(
  user: { id: string },
  ydoc = markedDoc(),
): Promise<{ symbolId: string }> {
  await using handle = await openTestClient()
  await handle.client.query('begin')
  await becomeUser(handle.client, user.id, 'collab@test.com', 'Collab', 'user')
  const symbolId = ydoc.guid
  await handle.client.query(
    `select app_public.create_symbol_with_document($1::uuid, $2::bytea, $3, $4, null)`,
    [
      symbolId,
      Buffer.from(Y.encodeStateAsUpdate(ydoc)),
      'Seeded symbol',
      `seeded-${symbolId.slice(0, 8)}`,
    ],
  )
  await handle.client.query('commit')
  return { symbolId }
}
