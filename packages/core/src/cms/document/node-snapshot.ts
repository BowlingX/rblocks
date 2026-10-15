import * as Y from 'yjs'

import { makeYDoc } from '#yjs'

import {
  type NodeMap,
  type NodeTree,
  type NodeValues,
  nodeMapSlotName,
  nodeMapType,
  symbolRefId,
} from './node-map.js'
import { openNodeTree, writeSubtreeDoc } from './remap-subtree.js'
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
  const slotName = nodeMapSlotName(node)
  const ownerType = owner && nodeMapType(owner)
  const slots =
    ownerType && Object.hasOwn(registry, ownerType)
      ? registry[ownerType]!.slots
      : undefined
  return Boolean(slotName && slots && Object.hasOwn(slots, slotName))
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
