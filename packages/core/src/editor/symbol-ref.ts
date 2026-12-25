import type { PageDocument, SchemaRegistry } from '#cms'

/** The symbol a node shows and its name, else the node's own; a null `symbolId` for a node that shows none. */
export function symbolRefOf<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
  nodeId: string,
) {
  const symbolId = doc.getSymbolRefId(nodeId) ?? null
  const symbolName = symbolId ? doc.getSymbolName(symbolId) : null
  return { symbolId, name: symbolName ?? doc.getNodeName(nodeId) ?? null }
}
