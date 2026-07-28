import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { StaticDocument } from '@rblocks/core/cms/static'

import { createPageDocument } from '@rblocks/core/cms'
import { serializeDocument } from '@rblocks/core/cms/static'
import { serializeWithFragments } from '@rblocks/core/yjs'

import type { RoomTarget } from '../collab/open-room.js'

import { withDocumentRoom } from '../collab/pool.js'

export interface LiveReadOptions extends RoomTarget {
  documentId: string
  registry: SchemaRegistry
}

export interface LiveReadResult {
  content: StaticDocument
  /** Null until something writes metadata; document types carry the defaults. */
  metadata: Record<string, unknown> | null
}

/**
 * `getMetaFieldsProxy` creates the fields map when missing, which would make
 * reading a document mutate it. Probing first keeps the read side-effect free.
 */
export function readMetadata(
  doc: PageDocument<SchemaRegistry>,
): Record<string, unknown> | null {
  if (!doc.getMetaFields()) return null
  return serializeWithFragments(doc.getMetaFieldsProxy()) as Record<
    string,
    unknown
  >
}

/**
 * Reads from the collaboration room, not the database: the DB copy is written
 * by a debounced store and can trail live edits by seconds, long enough that
 * an agent could address node ids that have already moved. The room holds the
 * same state `edit_document` mutates, so a read followed by an edit is consistent.
 *
 * Symbol bodies are NOT spliced in — this is exactly the tree the document
 * owns, the set of nodes an edit can address. A `$symbol-ref` node marks where
 * a symbol is placed; read its content by opening that symbol's own document.
 */
export async function readLiveDocument(
  options: LiveReadOptions,
): Promise<LiveReadResult> {
  return await withDocumentRoom(options, (ydoc) => {
    const doc = createPageDocument({
      ydoc,
      registry: options.registry,
      documentId: options.documentId,
    })
    return { content: serializeDocument(doc), metadata: readMetadata(doc) }
  })
}
