import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  decodeSymbolContent,
  encodeSymbolContent,
  undoableEdit,
} from '@rblocks/core/cms/document.js'

import type { SymbolContent } from '#protocol'
import type { SelectionStore } from '#selection'

import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

import { requireComponents } from './node-edits.js'

type Doc = PageDocument<SchemaRegistry>

/** The component with its descendants as the content of a new symbol; throws `rejected` where no symbol can take its place. */
export function extractSymbol(doc: Doc, nodeId: string): SymbolContent {
  requireComponents(doc, [nodeId])
  if (!doc.canCreateSymbolFromNode(nodeId)) {
    throw new BridgeError({
      code: 'rejected',
      message: `No symbol can take the place of ${nodeId}`,
    })
  }
  const { symbolId, symbolDoc } = doc.prepareSymbolFromNode(nodeId)
  const content = encodeSymbolContent(symbolDoc)
  symbolDoc.destroy()
  return { symbolId, content }
}

/** Puts a node that shows the symbol in the component's place as one undo step and selects it; its id is null when the component is gone. */
export function placeSymbol(
  doc: Doc,
  selection: SelectionStore,
  nodeId: string,
  { symbolId, content, name }: SymbolContent & { name: string },
) {
  const symbol = decodeSymbolContent(symbolId, content)
  const placed = undoableEdit(doc, () =>
    doc.commitPreparedSymbol(nodeId, symbol, name),
  )
  if (placed) selectNodes(selection, [placed])
  return { nodeId: placed }
}
