import { Redis as HocuspocusRedis } from '@hocuspocus/extension-redis'
import { type Extension, Hocuspocus } from '@hocuspocus/server'
import { Redis as IORedis } from 'ioredis'

import { config } from '#config.js'
import { auth } from '#lib/auth.js'

import type { CollabContext } from './context.js'

import { databaseExtension } from './persistence.js'

function buildExtensions(): Extension[] {
  const extensions: Extension[] = [databaseExtension]
  if (config.REDIS_URL) {
    extensions.push(
      new HocuspocusRedis({ redis: new IORedis(config.REDIS_URL) }),
    )
  }
  return extensions
}

export const hocuspocus = new Hocuspocus<CollabContext>({
  extensions: buildExtensions(),
  async onAuthenticate({ requestHeaders }) {
    const session = await auth.api.getSession({ headers: requestHeaders })
    if (!session) {
      throw new Error('Unauthorized')
    }
    return { session }
  },
})

export async function destroyCollaboration() {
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
