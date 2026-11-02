import { ownValue } from '#utils/own-value.js'

import type { PageDocument } from './create-page-document.js'
import type { RelativePosition } from './page-document-placement.js'

import { slotsOf } from './slot-rules.js'
import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type SchemaRegistry,
} from './types.js'

type Doc = PageDocument<SchemaRegistry>
type DropPolicyDoc = Pick<Doc, 'registry' | 'canDropType'>
type OutlineDoc = Pick<Doc, 'registry' | 'tree' | 'getNodeType' | 'getChildren'>

export type OutlineRowKind = 'component' | 'slot'

/** An outline label before localization: final text, or a slot or symbol placeholder for the UI to localize. */
export type OutlineLabelKey =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'slot'; readonly slotName: string }
  | { readonly kind: 'symbol' }

export interface OutlineNode {
  id: string
  /** The parent row; the document root for top-level nodes. */
  parentId: string | null
  kind: OutlineRowKind
  renamable: boolean
  /** Slots hold components; a component holds slots when its schema declares any. */
  canHaveChildren: boolean
}

export interface OutlineRow extends OutlineNode {
  labelKey: OutlineLabelKey
  /** The position among the parent's children. */
  order: number
}

export interface OutlineDropTarget {
  targetId: string
  /** `inside` a component drops into its first slot. */
  position: RelativePosition
}

const DROP_POSITIONS: readonly RelativePosition[] = [
  'before',
  'inside',
  'after',
]
const SYMBOL_LABEL: OutlineLabelKey = { kind: 'symbol' }
const NOTHING_SKIPPED: ReadonlySet<string> = new Set()

function isComponentType(type: string | null): type is string {
  return type !== null && type !== NODE_TYPE_SLOT
}

/** Whether `nodeId` is a component or symbol reference; slots and the root are structural. */
export function isSelectableNode(
  doc: Pick<Doc, 'getNodeType'>,
  nodeId: string,
) {
  return isComponentType(doc.getNodeType(nodeId))
}

function hasSlots(registry: SchemaRegistry, type: string | null) {
  return Object.keys(slotsOf(registry, type)).length > 0
}

export function outlineNode(
  doc: OutlineDoc,
  nodeId: string,
): OutlineNode | null {
  const type = doc.getNodeType(nodeId)
  if (!type) return null
  const isSlot = type === NODE_TYPE_SLOT
  return {
    id: nodeId,
    parentId: doc.tree.getNodeParentFromKey(nodeId),
    kind: isSlot ? 'slot' : 'component',
    renamable: !isSlot,
    canHaveChildren: isSlot || hasSlots(doc.registry, type),
  }
}

function typedLabel(doc: Doc, nodeId: string, node: NodeData) {
  if (node.type !== NODE_TYPE_SYMBOL_REF) {
    return ownValue(doc.registry, node.type)?.displayLabel ?? node.type
  }
  const symbolId = doc.getSymbolRefId(nodeId)
  return (symbolId && doc.getSymbolName(symbolId)) ?? null
}

export function outlineLabelKey(
  doc: Doc,
  nodeId: string,
  node: NodeData,
): OutlineLabelKey {
  if (node.type === NODE_TYPE_SLOT) {
    return { kind: 'slot', slotName: node.slotName || 'slot' }
  }
  const text = doc.getNodeName(nodeId) ?? typedLabel(doc, nodeId, node)
  return text === null ? SYMBOL_LABEL : { kind: 'text', text }
}

function* walk(
  doc: OutlineDoc,
  parentId: string,
  skipped: ReadonlySet<string>,
): Generator<{ id: string; order: number }> {
  for (const [order, id] of doc.getChildren(parentId).entries()) {
    if (skipped.has(id)) continue
    yield { id, order }
    yield* walk(doc, id, skipped)
  }
}

/** Every node below the document root, depth first in document order. */
export function outlineRows(doc: Doc): OutlineRow[] {
  const rows: OutlineRow[] = []
  for (const { id, order } of walk(
    doc,
    doc.tree.getRootId(),
    NOTHING_SKIPPED,
  )) {
    const node = outlineNode(doc, id)
    const data = doc.getNode(id)
    if (node && data) {
      rows.push({ ...node, labelKey: outlineLabelKey(doc, id, data), order })
    }
  }
  return rows
}

/** Whether `draggedType` (any type when unknown) can go inside `node`; slot-less types are ruled out up front. */
export function canDropInside(
  doc: DropPolicyDoc,
  node: { id: string; type: string | null },
  draggedType: string | null | undefined,
  slotName?: string,
) {
  if (!hasSlots(doc.registry, node.type)) return false
  return (
    !draggedType || doc.canDropType(draggedType, node.id, 'inside', slotName)
  )
}

export function canDropOnNode(
  doc: DropPolicyDoc,
  target: { id: string; type: string },
  position: RelativePosition,
  draggedType: string | null | undefined,
) {
  const isSlot = target.type === NODE_TYPE_SLOT
  if (isSlot && position !== 'inside') return false
  if (!isSlot && position === 'inside') {
    return canDropInside(doc, target, draggedType)
  }
  return !draggedType || doc.canDropType(draggedType, target.id, position)
}

function movableTypes(doc: OutlineDoc, nodeIds: readonly string[]) {
  const types: string[] = []
  for (const id of nodeIds) {
    const type = doc.getNodeType(id)
    if (!type || type === NODE_TYPE_SLOT) return []
    types.push(type)
  }
  return types
}

/** Every row position that accepts all of `nodeIds` at once, outside their own subtrees; none when one of them cannot move. */
export function dropTargetsFor(
  doc: Doc,
  nodeIds: readonly string[],
): OutlineDropTarget[] {
  const types = movableTypes(doc, nodeIds)
  if (types.length === 0) return []
  const targets: OutlineDropTarget[] = []
  for (const { id } of walk(doc, doc.tree.getRootId(), new Set(nodeIds))) {
    const type = doc.getNodeType(id)
    if (!type) continue
    for (const position of DROP_POSITIONS) {
      const target = { id, type }
      if (
        types.every((dragged) => canDropOnNode(doc, target, position, dragged))
      ) {
        targets.push({ targetId: id, position })
      }
    }
  }
  return targets
}
