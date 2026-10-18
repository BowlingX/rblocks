import 'server-only'
import { cache } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import { createPreviewRuntime } from '@rblocks/core/preview/server'

import type { App } from '../define.js'

import { getPreviewSession } from './session.js'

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
          session,
          endpoint: app.env.BLOCKS_GRAPHQL_URL,
          collections: app.collections,
          documentTypeRegistry: app.documentTypeRegistry,
          schemaRegistry: app.schemaRegistry,
          resolve: app.resolve,
          resolveDocumentHref: app.resolveDocumentHref,
          onFailures: (failures) => app.onDegraded('preview', failures),
        })
      : null
  },
)
