import type { Extension, Hocuspocus } from '@hocuspocus/server'
import type { Pool } from 'pg'

import { logger } from '@rblocks/core/logger'
import { MAX_ROOMS_PER_SOCKET } from '@rblocks/core/sync/room-limit'

import { config } from '#config.js'

import type { CollabContext } from './context.js'

import { collabReadOnly } from './authenticate.js'
import {
  connectionAwarenessLimits,
  dropOversizedAwarenessStates,
} from './awareness-limits.js'
import { createDatabaseExtension } from './persistence.js'
import { createRedisExtension } from './redis.js'
import { TracedHocuspocus } from './traced.js'
import { connectionUpdateLimits } from './update-limits.js'

export type Collaboration = Hocuspocus<CollabContext>

function buildExtensions(pool: Pool) {
  const extensions: Extension[] = [createDatabaseExtension(pool)]
  if (config.REDIS_URL) extensions.push(createRedisExtension(config.REDIS_URL))
  return extensions
}

function socketRooms() {
  const bySocket = new WeakMap<Headers, number>()
  return {
    open(socket: Headers) {
      const rooms = bySocket.get(socket) ?? 0
      if (rooms >= MAX_ROOMS_PER_SOCKET) {
        throw new Error('Too many documents open on this connection')
      }
      bySocket.set(socket, rooms + 1)
    },
    close(socket: Headers) {
      const rooms = bySocket.get(socket)
      if (rooms) bySocket.set(socket, rooms - 1)
    },
  }
}

export function createCollaboration(pool: Pool): Collaboration {
  const rooms = socketRooms()
  const awarenessLimits = connectionAwarenessLimits()
  const updateLimits = connectionUpdateLimits()
  return new TracedHocuspocus<CollabContext>({
    extensions: buildExtensions(pool),
    onAuthenticate({ context, connectionConfig, requestHeaders }) {
      // The upgrade gate resolved this and passed it to `handleConnection`; a
      // connection that reached here without one is not authenticated at all.
      if (!context.userId) {
        throw new Error('Unauthorized')
      }
      rooms.open(requestHeaders)
      // RLS rejects the persisted write, but only after it's broadcast to the
      // room and Hocuspocus swallows the store failure. readOnly stops it at the source.
      connectionConfig.readOnly = collabReadOnly(context)
      return Promise.resolve(context)
    },
    onDisconnect({ requestHeaders }) {
      rooms.close(requestHeaders)
      return Promise.resolve()
    },
    beforeSync({ connection, document, type, payload }) {
      updateLimits.assertAcceptable(connection, document, { type, payload })
      return Promise.resolve()
    },
    beforeHandleAwareness({
      states,
      awareness,
      connection,
      documentName,
      socketId,
    }) {
      const oversized = dropOversizedAwarenessStates(states)
      if (!connection) return Promise.resolve()
      const known = awareness.getStates()
      const excess = awarenessLimits.dropExcessClients(
        connection,
        states,
        (clientId) => known.has(clientId),
      )
      if (
        oversized.length + excess.length > 0 &&
        awarenessLimits.isFirstDrop(connection)
      ) {
        logger.warn(
          {
            component: 'collaboration',
            documentName,
            socketId,
            oversized,
            excess,
          },
          'Dropped awareness states over the size or per-connection client limit; later drops on this connection are not logged',
        )
      }
      return Promise.resolve()
    },
  })
}

export async function destroyCollaboration(hocuspocus: Collaboration) {
  await new Promise<void>((resolve) => {
    try {
      hocuspocus.configuration.extensions.push({
        afterUnloadDocument() {
          if (hocuspocus.getDocumentsCount() === 0) resolve()
          return Promise.resolve()
        },
      })
      if (hocuspocus.getDocumentsCount() === 0) resolve()
      hocuspocus.closeConnections()
      hocuspocus.flushPendingStores()
    } catch (error) {
      logger.error(
        { err: error, component: 'collaboration' },
        'Failed to flush pending stores',
      )
      resolve()
    }
  })
  await hocuspocus.hooks('onDestroy', { instance: hocuspocus })
}
