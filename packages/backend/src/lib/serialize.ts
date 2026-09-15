import type { StaticDocument } from '@rblocks/core/cms/static'

import {
  createPageDocument,
  NODE_TYPE_SYMBOL_REF,
} from '@rblocks/core/cms/document.js'
import { serializeDocument } from '@rblocks/core/cms/static/serialize.js'
import { makeYDoc } from '@rblocks/core/yjs'
import * as Y from 'yjs'

interface SerializedResult {
  staticDoc: StaticDocument
  symbolRefs: string[]
  metadata: Record<string, unknown>
}

export function serializeFromBinary(binary: Buffer): SerializedResult {
  using ydoc = makeYDoc()
  Y.applyUpdate(ydoc, new Uint8Array(binary))
  const doc = createPageDocument({ ydoc, registry: {} })

  const symbolRefs: string[] = []
  for (const nodeId of doc.getAllNodeIds()) {
    const node = doc.getNode(nodeId)
    if (node?.type === NODE_TYPE_SYMBOL_REF) {
      symbolRefs.push(node.symbolId)
    }
  }

  const metadata = doc.getMeta().toJSON() as Record<string, unknown>

  return {
    staticDoc: serializeDocument(doc),
    symbolRefs: [...new Set(symbolRefs)],
    metadata,
  }
}

/**
 * Load `binary` into a GC-enabled Y.Doc and re-encode it. Used at publish
 * time to compact history snapshots so deleted items are dropped.
 */
export function compactYjsBinary(binary: Buffer): Buffer {
  using ydoc = makeYDoc({ gc: true })
  Y.applyUpdate(ydoc, new Uint8Array(binary))
  return Buffer.from(Y.encodeStateAsUpdate(ydoc))
}
