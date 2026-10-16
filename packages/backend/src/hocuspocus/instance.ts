import type { Pool } from 'pg'

import { Redis as HocuspocusRedis } from '@hocuspocus/extension-redis'
import { type Extension, Hocuspocus } from '@hocuspocus/server'
import { Redis as IORedis } from 'ioredis'

import { config } from '#config.js'

import type { CollabContext } from './context.js'

import { collabReadOnly } from './authenticate.js'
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

/** Far above the rooms one page opens for its symbols; each room a socket opens loads a document. */
const MAX_ROOMS_PER_SOCKET = 200

function socketRooms() {
  const bySocket = new Map<string, Set<string>>()
  return {
    open(socketId: string, documentName: string) {
      const rooms = bySocket.get(socketId) ?? new Set<string>()
      if (!rooms.has(documentName) && rooms.size >= MAX_ROOMS_PER_SOCKET) {
        throw new Error('Too many documents open on this connection')
      }
      rooms.add(documentName)
      bySocket.set(socketId, rooms)
    },
    close(socketId: string, documentName: string) {
      const rooms = bySocket.get(socketId)
      rooms?.delete(documentName)
      if (rooms?.size === 0) bySocket.delete(socketId)
    },
  }
}

export function createCollaboration(pool: Pool) {
  const rooms = socketRooms()
  return new Hocuspocus<CollabContext>({
    extensions: buildExtensions(pool),
    onAuthenticate({ context, connectionConfig, socketId, documentName }) {
      // The upgrade gate resolved this and passed it to `handleConnection`; a
      // connection that reached here without one is not authenticated at all.
      if (!context.userId) {
        throw new Error('Unauthorized')
      }
      rooms.open(socketId, documentName)
      // RLS rejects the persisted write, but only after it's broadcast to the
      // room and Hocuspocus swallows the store failure. readOnly stops it at the source.
      connectionConfig.readOnly = collabReadOnly(context)
      return Promise.resolve(context)
    },
    onDisconnect({ socketId, documentName }) {
      rooms.close(socketId, documentName)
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
      console.error(error)
      resolve()
    }
  })
  await hocuspocus.hooks('onDestroy', { instance: hocuspocus })
}
