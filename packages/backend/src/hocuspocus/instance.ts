import type { Pool } from 'pg'

import { Redis as HocuspocusRedis } from '@hocuspocus/extension-redis'
import { type Extension, Hocuspocus } from '@hocuspocus/server'
import { logger } from '@rblocks/core/logger'
import { MAX_ROOMS_PER_SOCKET } from '@rblocks/core/sync/room-limit'
import { Redis as IORedis } from 'ioredis'

import { config } from '#config.js'

import type { CollabContext } from './context.js'

import { collabReadOnly } from './authenticate.js'
import {
  connectionAwarenessLimits,
  dropOversizedAwarenessStates,
} from './awareness-limits.js'
import { createDatabaseExtension } from './persistence.js'

export type Collaboration = Hocuspocus<CollabContext>

function buildExtensions(pool: Pool) {
  const extensions: Extension[] = [createDatabaseExtension(pool)]
  if (config.REDIS_URL) {
    extensions.push(
      new HocuspocusRedis({ redis: new IORedis(config.REDIS_URL) }),
    )
  }
  return extensions
}

function socketRooms() {
  const bySocket = new WeakMap<Headers, Set<string>>()
  return {
    open(socket: Headers, documentName: string) {
      const rooms = bySocket.get(socket) ?? new Set<string>()
      if (!rooms.has(documentName) && rooms.size >= MAX_ROOMS_PER_SOCKET) {
        throw new Error('Too many documents open on this connection')
      }
      bySocket.set(socket, rooms.add(documentName))
    },
    close(socket: Headers, documentName: string) {
      bySocket.get(socket)?.delete(documentName)
    },
  }
}

export function createCollaboration(pool: Pool) {
  const rooms = socketRooms()
  const awarenessLimits = connectionAwarenessLimits()
  return new Hocuspocus<CollabContext>({
    extensions: buildExtensions(pool),
    onAuthenticate({
      context,
      connectionConfig,
      requestHeaders,
      documentName,
    }) {
      // The upgrade gate resolved this and passed it to `handleConnection`; a
      // connection that reached here without one is not authenticated at all.
      if (!context.userId) {
        throw new Error('Unauthorized')
      }
      rooms.open(requestHeaders, documentName)
      // RLS rejects the persisted write, but only after it's broadcast to the
      // room and Hocuspocus swallows the store failure. readOnly stops it at the source.
      connectionConfig.readOnly = collabReadOnly(context)
      return Promise.resolve(context)
    },
    onDisconnect({ requestHeaders, documentName, socketId }) {
      rooms.close(requestHeaders, documentName)
      awarenessLimits.forget(socketId, documentName)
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
        socketId,
        documentName,
        states,
        (clientId) => known.has(clientId),
      )
      if (
        oversized.length + excess.length > 0 &&
        awarenessLimits.isFirstDrop(socketId, documentName)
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
