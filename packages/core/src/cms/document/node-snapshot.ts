import * as Y from 'yjs'

import { ownValue } from '#utils/own-value.js'
import { makeYDoc } from '#yjs'

import type { PageDocument } from './create-page-document.js'

import { decodeUpdateBase64 } from '../encode-doc.js'
import {
  type NodeMap,
  type NodeTree,
  type NodeValues,
  nodeMapSlotName,
  nodeMapType,
  symbolRefId,
} from './node-map.js'
import { type NodeTarget, placementFor } from './node-target.js'
import { openNodeTree, writeSubtreeDoc } from './remap-subtree.js'
import { slotsOf } from './slot-rules.js'
import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from './types.js'

const ROOT = 'root'

export interface NodeSnapshot {
  tree: NodeTree
  values: NodeValues
  rootId: string
  rootType: string
}

/** A node and its descendants as a standalone Yjs update, readable without the source document. */
export function encodeNodeSnapshot(
  tree: NodeTree,
  values: NodeValues,
  nodeId: string,
) {
  using snapshot = makeYDoc()
  writeSubtreeDoc(snapshot, { tree, values }, nodeId)
  return Y.encodeStateAsUpdate(snapshot)
}

/** Reads an {@link encodeNodeSnapshot} update; null when it holds no node. */
export function decodeNodeSnapshot(update: Uint8Array): NodeSnapshot | null {
  const snapshot = new Y.Doc()
  try {
    Y.applyUpdate(snapshot, update)
  } catch {
    return null
  }
  const { tree, values } = openNodeTree(snapshot)
  const [rootId] = tree.getNodeChildrenFromKey(ROOT)
  const root = rootId ? values.get(rootId) : null
  return rootId && root
    ? { tree, values, rootId, rootType: nodeMapType(root) }
    : null
}

function fitsRegistry(
  snapshot: NodeSnapshot,
  id: string,
  node: NodeMap,
  registry: SchemaRegistry,
) {
  const type = nodeMapType(node)
  if (type === NODE_TYPE_SYMBOL_REF) return true
  if (type !== NODE_TYPE_SLOT) return Object.hasOwn(registry, type)
  const owner = snapshot.values.get(snapshot.tree.getNodeParentFromKey(id)!)
  const slots = slotsOf(registry, owner ? nodeMapType(owner) : null)
  return ownValue(slots, nodeMapSlotName(node)) !== undefined
}

/**
 * Whether every node of the snapshot still exists in `registry` and no symbol
 * reference in it points at `documentId`, the document receiving the paste.
 */
export function isSnapshotCompatible(
  snapshot: NodeSnapshot,
  registry: SchemaRegistry,
  documentId: string,
) {
  for (const [id, node] of snapshot.values.entries()) {
    if (!node) continue
    if (!fitsRegistry(snapshot, id, node, registry)) return false
    if (symbolRefId(node) === documentId) return false
  }
  return true
}

/** Reads a base64 {@link encodeNodeSnapshot} update, as clipboards carry it; null when it is unreadable. */
export function decodeNodeSnapshotBase64(encoded: string) {
  try {
    return decodeNodeSnapshot(decodeUpdateBase64(encoded))
  } catch {
    return null
  }
}

/** The clipboard's paste order: after the node, else into its first slot that takes the copy. */
const PASTE_ORDER = ['after', 'inside'] as const

/**
 * Where `snapshot` pastes for `nodeId`, or at the document root without one;
 * null when it no longer fits the document or nothing takes it.
 */
export function pastePlacement(
  doc: PageDocument<SchemaRegistry>,
  snapshot: NodeSnapshot,
  nodeId: string | null,
): NodeTarget | null {
  if (!isSnapshotCompatible(snapshot, doc.registry, doc.documentId)) {
    return null
  }
  return placementFor(doc, snapshot.rootType, nodeId, PASTE_ORDER)
}
