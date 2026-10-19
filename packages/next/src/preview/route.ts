import {
  createPreviewHandler,
  fetchPreviewVariants,
  previewSource,
} from '@rblocks/core/preview/server'
import { cookies, draftMode } from 'next/headers'

import {
  type PreviewApp,
  previewServices,
  readPreviewCookie,
  writePreviewCookie,
} from '#preview/session.js'
import { draftTokenClient } from '#server.js'

export function previewRoute(app: PreviewApp) {
  return createPreviewHandler({
    siteUrl: app.env.BLOCKS_SELF_URL,
    excludedPaths: ['/_next', '/api', app.paths.api, app.paths.pages],
    authorize: previewServices(app).authorize,
    read: () => readPreviewCookie(app),
    write: (session) => writePreviewCookie(app, session),
    variants: (documentId) =>
      fetchPreviewVariants(
        previewSource(app.env.BLOCKS_GRAPHQL_URL, draftTokenClient()),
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
