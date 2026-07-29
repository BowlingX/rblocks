import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { StaticDocument, StaticNode } from '@rblocks/core/cms/static'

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
  /** Editor-facing node names, by node id. Only nodes that carry one appear. */
  names: Record<string, string>
}

/** Names live in each node's Yjs `meta`, which the published projection drops. */
function collectNames(
  doc: PageDocument<SchemaRegistry>,
  nodes: readonly StaticNode[],
  into: Record<string, string> = {},
): Record<string, string> {
  for (const node of nodes) {
    const name = doc.getNodeName(node.id)
    if (name) into[node.id] = name
    collectNames(doc, node.children, into)
  }
  return into
}

export function readMetadata(
  doc: PageDocument<SchemaRegistry>,
): Record<string, unknown> | null {
  if (!doc.getMetaFields()) return null
  return serializeWithFragments(doc.getMetaFieldsProxy()) as Record<
    string,
    unknown
  >
}

export async function readLiveDocument(
  options: LiveReadOptions,
): Promise<LiveReadResult> {
  return await withDocumentRoom(options, (ydoc) => {
    const doc = createPageDocument({
      ydoc,
      registry: options.registry,
      documentId: options.documentId,
    })
    const content = serializeDocument(doc)
    return {
      content,
      metadata: readMetadata(doc),
      names: collectNames(doc, content.root),
    }
  })
}
