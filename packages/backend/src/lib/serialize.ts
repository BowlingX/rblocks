import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import {
  serializeDocument,
  type StaticDocument,
} from '@rblocks/core/cms/static'
import * as Y from 'yjs'

interface SerializedResult {
  staticDoc: StaticDocument
  symbolRefs: string[]
}

export function serializeFromBinary(binary: Buffer): SerializedResult {
  const ydoc = new Y.Doc()
  try {
    Y.applyUpdate(ydoc, new Uint8Array(binary))
    const doc = createPageDocument({ ydoc, registry: {} })

    const symbolRefs: string[] = []
    for (const nodeId of doc.getAllNodeIds()) {
      const node = doc.getNode(nodeId)
      if (node?.type === NODE_TYPE_SYMBOL_REF) {
        symbolRefs.push(node.symbolId)
      }
    }

    return {
      staticDoc: serializeDocument(doc),
      symbolRefs: [...new Set(symbolRefs)],
    }
  } finally {
    ydoc.destroy()
  }
}
