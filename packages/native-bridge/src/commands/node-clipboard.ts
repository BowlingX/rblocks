import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  decodeNodeSnapshot,
  decodeUpdateBase64,
  encodeUpdateBase64,
  isSnapshotCompatible,
} from '@rblocks/core/cms'
import {
  countComponents,
  isSelectableNode,
  parentNodeOf,
  pasteNodeCommand,
  placementFor,
  siblingOf,
} from '@rblocks/core/cms/document.js'
import { type IntlShape } from 'react-intl'

import type { SelectionStore } from '#selection'

import { nodeLabel } from '#measure'
import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

import { requireComponents } from './node-edits.js'

type Doc = PageDocument<SchemaRegistry>

/** Mirrors the web clipboard's paste order: after the node, else into its first slot that takes the copy. */
const PASTE_ORDER = ['after', 'inside'] as const

function decodeSnapshot(encoded: string) {
  try {
    return decodeNodeSnapshot(decodeUpdateBase64(encoded))
  } catch {
    return null
  }
}

/** The copy and where it lands for `nodeId`, or at the document root without one; null when nothing takes it. */
function pasteTarget(doc: Doc, encoded: string, nodeId: string | null) {
  const snapshot = decodeSnapshot(encoded)
  if (
    !snapshot ||
    !isSnapshotCompatible(snapshot, doc.registry, doc.documentId)
  ) {
    return null
  }
  const placement = placementFor(doc, snapshot.rootType, nodeId, PASTE_ORDER)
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
  const parentId = first ? parentNodeOf(doc, first) : null
  return {
    moveUp: first !== undefined && siblingOf(doc, first, -1) !== null,
    moveDown: last !== undefined && siblingOf(doc, last, 1) !== null,
    paste:
      snapshot !== null && pasteTarget(doc, snapshot, last ?? null) !== null,
    parentId: parentId && isSelectableNode(doc, parentId) ? parentId : null,
  }
}
