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

export function createCollaboration(pool: Pool) {
  return new Hocuspocus<CollabContext>({
    extensions: buildExtensions(pool),
    onAuthenticate({ context, connectionConfig }) {
      // The upgrade gate resolved this and passed it to `handleConnection`; a
      // connection that reached here without one is not authenticated at all.
      if (!context.userId) {
        throw new Error('Unauthorized')
      }
      // RLS rejects the persisted write, but only after it's broadcast to the
      // room and Hocuspocus swallows the store failure. readOnly stops it at the source.
      connectionConfig.readOnly = collabReadOnly(context)
      return Promise.resolve(context)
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
