import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { createPageDocument } from '@rblocks/core/cms'

import type { RoomTarget } from '#collab/open-room.js'

import { withDocumentRoom } from '#collab/pool.js'

export interface LiveReadOptions extends RoomTarget {
  documentId: string
  registry: SchemaRegistry
}

export type LiveReader<Result> = (doc: PageDocument<SchemaRegistry>) => Result

export async function readLiveDocument<Result>(
  options: LiveReadOptions,
  read: LiveReader<Result>,
) {
  return await withDocumentRoom(options, (ydoc) => {
    using doc = createPageDocument({
      ydoc,
      registry: options.registry,
      documentId: options.documentId,
    })
    return read(doc)
  })
}
