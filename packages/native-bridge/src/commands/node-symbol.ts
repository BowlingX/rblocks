import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  decodeSymbolContent,
  encodeSymbolContent,
  placeSymbolCommand,
  unlinkSymbolCommand,
} from '@rblocks/core/cms/document.js'

import type { SymbolContent } from '#protocol'
import type { SelectionStore } from '#selection'

import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

import { requireComponents } from './node-edits.js'

type Doc = PageDocument<SchemaRegistry>

const rejected = (message: string) =>
  new BridgeError({ code: 'rejected', message })

/** The component with its descendants as the content of a new symbol; throws `rejected` where no symbol can take its place. */
export function extractSymbol(doc: Doc, nodeId: string): SymbolContent {
  requireComponents(doc, [nodeId])
  if (!doc.canCreateSymbolFromNode(nodeId)) {
    throw rejected(`No symbol can take the place of ${nodeId}`)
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
  const placed = placeSymbolCommand(doc, nodeId, symbol, name)
  if (placed) selectNodes(selection, [placed])
  return { nodeId: placed }
}

/** Puts a copy of what the symbol of `nodeId` holds in its place as one undo step and selects it; throws `rejected` until the symbol has loaded and where its place takes none of it. */
export function unlinkSymbol(
  doc: Doc,
  selection: SelectionStore,
  nodeId: string,
) {
  requireComponents(doc, [nodeId])
  if (!doc.canUnlinkSymbol(nodeId)) {
    throw rejected(`Nothing can take the place of ${nodeId}`)
  }
  const nodeIds = unlinkSymbolCommand(doc, nodeId)
  selectNodes(selection, nodeIds)
  return { nodeIds }
}
