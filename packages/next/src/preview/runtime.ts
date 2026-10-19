import 'server-only'
import { cache } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import {
  createPreviewRuntime,
  previewSource,
} from '@rblocks/core/preview/server'

import type { App } from '#define.js'

import { declaredFor } from '#content/read.js'
import { getPreviewSession } from '#preview/session.js'
import { draftTokenClient } from '#server.js'

/** The request's shared content/resolver context; never pass it to a Client Component or a shared cache. */
export const getPreviewRuntime = cache(
  async <
    S extends SchemaRegistry,
    D extends DocumentTypeRegistry,
    C extends CollectionRegistry,
  >(
    app: App<S, D, C>,
  ) => {
    const session = await getPreviewSession(app)
    return session
      ? createPreviewRuntime({
          context: session.context,
          source: previewSource(app.env.BLOCKS_GRAPHQL_URL, draftTokenClient()),
          collections: app.collections,
          documentTypeRegistry: app.documentTypeRegistry,
          declared: (resolver) => declaredFor(app, resolver),
          resolve: app.resolve,
          resolveDocumentHref: app.resolveDocumentHref,
          onFailures: (failures) => app.onDegraded('preview', failures),
        })
      : null
  },
)
