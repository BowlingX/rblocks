import {
  createPreviewHandler,
  fetchPreviewVariants,
} from '@rblocks/core/preview/server'
import { cookies, draftMode } from 'next/headers'

import type { App } from '../define.js'

import {
  previewServices,
  readPreviewCookie,
  writePreviewCookie,
} from './session.js'

export function previewRoute(app: App) {
  return createPreviewHandler({
    siteUrl: app.env.BLOCKS_SELF_URL,
    excludedPaths: [app.paths.api, app.paths.pages],
    authorize: previewServices(app).authorize,
    read: () => readPreviewCookie(app),
    write: (session) => writePreviewCookie(app, session),
    variants: (session, documentId) =>
      fetchPreviewVariants(
        {
          endpoint: app.env.BLOCKS_GRAPHQL_URL,
          fetchInit: {
            cache: 'no-store',
            headers: { authorization: `Bearer ${session.accessToken}` },
          },
        },
        documentId,
      ),
    enable: async () => {
      ;(await draftMode()).enable()
    },
    disable: async () => {
      ;(await draftMode()).disable()
      ;(await cookies()).delete(previewServices(app).cookieName)
    },
  })
}
