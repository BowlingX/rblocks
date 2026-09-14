import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { StaticDocument } from '@rblocks/core/internal/cms/static/types.js'

import {
  collectSymbolRefs,
  inlineSymbols,
  serializeDocument,
} from '@rblocks/core/internal/cms/static/serialize.js'

type DemoDocument = PageDocument<SchemaRegistry>

function collectSymbolDocs(doc: DemoDocument, queue: string[]) {
  const map = new Map<string, StaticDocument>()
  while (queue.length > 0) {
    const id = queue.shift()!
    if (map.has(id)) continue
    const symbolDoc = doc.getSymbolPageDoc(id)
    if (!symbolDoc) continue
    const serialized = serializeDocument(symbolDoc)
    map.set(id, serialized)
    queue.push(...collectSymbolRefs(serialized.root))
  }
  return map
}

/**
 * Client mirror of the backend `resolvedDocument`: serializes the live Yjs
 * document with all embedded symbols inlined, at the moment of the call.
 */
export function snapshotFromDoc(doc: DemoDocument): StaticDocument {
  const page = serializeDocument(doc)
  const symbolMap = collectSymbolDocs(doc, collectSymbolRefs(page.root))
  if (symbolMap.size === 0) return page
  return { root: inlineSymbols(page.root, symbolMap) }
}
