import type * as Y from 'yjs'

import type { PageDocument, SchemaRegistry } from '#cms'

import { slugify } from '../create-node/slugify.js'

export type CreateSymbolMutationFn = (input: {
  symbolId: string
  symbolDoc: Y.Doc
  name: string
  slug: string
}) => Promise<unknown>

export async function convertNodeToSymbol(
  doc: PageDocument<SchemaRegistry>,
  createSymbol: CreateSymbolMutationFn,
  input: { nodeId: string; name: string },
): Promise<string | null> {
  const prepared = doc.prepareSymbolFromNode(input.nodeId)
  await createSymbol({
    symbolId: prepared.symbolId,
    symbolDoc: prepared.symbolDoc,
    name: input.name,
    slug: slugify(input.name) || prepared.symbolId.slice(0, 8),
  })
  return doc.commitPreparedSymbol(input.nodeId, prepared, input.name)
}
