import { Hocuspocus } from '@hocuspocus/server'

import { auth } from '#lib/auth.js'

import type { CollabContext } from './context.js'

import { databaseExtension } from './persistence.js'

export const hocuspocus = new Hocuspocus<CollabContext>({
  extensions: [databaseExtension],
  async onAuthenticate({ request }) {
    const session = await auth.api.getSession(request)
    if (!session) {
      throw new Error('Unauthorized')
    }
    return { session }
  },
})
