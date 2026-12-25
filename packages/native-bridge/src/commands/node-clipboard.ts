import type {
  NodeSnapshot,
  PageDocument,
  SchemaRegistry,
} from '@rblocks/core/cms'

import { encodeUpdateBase64 } from '@rblocks/core/cms'
import {
  countComponents,
  decodeNodeSnapshotBase64,
  isSelectableNode,
  parentNodeOf,
  pasteNodeCommand,
  pastePlacement,
} from '@rblocks/core/cms/document.js'
import { type IntlShape } from 'react-intl'

import type { SelectionStore } from '#selection'

import { nodeLabel } from '#measure'
import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

import { edgeMove, requireComponents } from './node-edits.js'
import { insertPlaces } from './node-insert.js'

type Doc = PageDocument<SchemaRegistry>

let decoded: { encoded: string; snapshot: NodeSnapshot | null } | null = null

function decodeSnapshot(encoded: string) {
  if (decoded?.encoded !== encoded) {
    decoded = { encoded, snapshot: decodeNodeSnapshotBase64(encoded) }
  }
  return decoded.snapshot
}

/** The copy and where it lands for `nodeId`, or at the document root without one; null when nothing takes it. */
function pasteTarget(doc: Doc, encoded: string, nodeId: string | null) {
  const snapshot = decodeSnapshot(encoded)
  const placement = snapshot && pastePlacement(doc, snapshot, nodeId)
  return placement && { snapshot, placement }
}

/** Copies a component and its descendants for `pasteNode`. */
export function copyNode(doc: Doc, intl: IntlShape, nodeId: string) {
  requireComponents(doc, [nodeId])
  return {
    clip: {
      label: nodeLabel(doc, intl, nodeId),
      count: countComponents(doc, nodeId),
      snapshot: encodeUpdateBase64(doc.copyNode(nodeId)),
    },
  }
}

/** Inserts a copy as one undo step for `nodeId`, or at the root, and selects it; throws `rejected` where nothing takes it. */
export function pasteNode(
  doc: Doc,
  selection: SelectionStore,
  snapshot: string,
  nodeId: string | null,
) {
  if (nodeId !== null) requireComponents(doc, [nodeId])
  const target = pasteTarget(doc, snapshot, nodeId)
  if (!target) {
    throw new BridgeError({
      code: 'rejected',
      message: `Nothing takes the copy at ${nodeId ?? 'the root'}`,
    })
  }
  const pasted = pasteNodeCommand(doc, target.snapshot, target.placement)
  selectNodes(selection, [pasted])
  return { nodeId: pasted }
}

/** Which node commands run for components in document order; paste goes to the last one, or the root without any. */
export function nodeCommands(
  doc: Doc,
  nodeIds: readonly string[],
  snapshot: string | null,
) {
  requireComponents(doc, nodeIds)
  const first = nodeIds.at(0)
  const last = nodeIds.at(-1)
  const only = nodeIds.length === 1 ? first : undefined
  return {
    moveUp: edgeMove(doc, nodeIds, -1) !== null,
    moveDown: edgeMove(doc, nodeIds, 1) !== null,
    paste:
      snapshot !== null && pasteTarget(doc, snapshot, last ?? null) !== null,
    parentId: first ? selectableParentOf(doc, first) : null,
    insert: insertPlaces(doc, nodeIds),
    symbolId: only ? doc.getSymbolRefId(only) : null,
    createsSymbol: only !== undefined && doc.canCreateSymbolFromNode(only),
    unlinksSymbol: only !== undefined && doc.canUnlinkSymbol(only),
  }
}

/** The component whose slot holds `nodeId`; null at the document root or where the canvas can't select it. */
export function selectableParentOf(doc: Doc, nodeId: string) {
  const parentId = parentNodeOf(doc, nodeId)
  return parentId && isSelectableNode(doc, parentId) ? parentId : null
}
