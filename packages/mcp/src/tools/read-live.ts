import type { SchemaRegistry } from '@rblocks/core/cms'

import { createPageDocument } from '@rblocks/core/cms'

import type { RoomTarget } from '#collab/open-room.js'

import { withDocumentRoom } from '#collab/pool.js'

import { readLiveFields } from './live-document.js'

export interface LiveReadOptions extends RoomTarget {
  documentId: string
  registry: SchemaRegistry
}

export async function readLiveDocument(options: LiveReadOptions) {
  return await withDocumentRoom(options, (ydoc) => {
    using doc = createPageDocument({
      ydoc,
      registry: options.registry,
      documentId: options.documentId,
    })
    return readLiveFields(doc)
  })
}
