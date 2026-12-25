import * as Y from 'yjs'

import type { PreparedSymbol } from './symbol-from-node.js'

import { decodeUpdateBase64, encodeUpdateBase64 } from '../encode-doc.js'

/** A symbol's content as `createSymbolWithDocument` takes it. */
export function encodeSymbolContent(symbolDoc: Y.Doc) {
  return encodeUpdateBase64(Y.encodeStateAsUpdate(symbolDoc))
}

/** The symbol with content from `encodeSymbolContent`, for `commitPreparedSymbol`. */
export function decodeSymbolContent(
  symbolId: string,
  content: string,
): PreparedSymbol {
  const symbolDoc = new Y.Doc({ guid: symbolId })
  Y.applyUpdate(symbolDoc, decodeUpdateBase64(content))
  return { symbolId, symbolDoc }
}
