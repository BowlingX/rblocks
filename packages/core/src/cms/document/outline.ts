import { getOrCreate } from '#utils/get-or-create.js'
import { ownValue } from '#utils/own-value.js'

import type { PageDocument } from './create-page-document.js'
import type { RelativePosition } from './page-document-placement.js'

import { slotsOf } from './slot-rules.js'
import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from './types.js'

type Doc = PageDocument<SchemaRegistry>
type DropPolicyDoc = Pick<Doc, 'registry' | 'canDropType'>
type WalkDoc = Pick<Doc, 'getChildren'>

export type OutlineRowKind = 'component' | 'slot'

/** An outline label before localization: final text, or a slot or symbol placeholder for the UI to localize. */
export type OutlineLabelKey =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'slot'; readonly slotName: string }
  | { readonly kind: 'symbol' }

/** What a label reads besides the node id; `slotName` only matters for slot nodes. */
export interface OutlineLabelSource {
  type: string
  slotName?: string | undefined
}

export interface OutlineNode {
  id: string
  /** The parent row; the document root for top-level nodes. */
  parentId: string | null
  kind: OutlineRowKind
}

export interface OutlineRow extends OutlineNode {
  labelKey: OutlineLabelKey
  /** The position among the parent's children. */
  order: number
  /** Slots hold components; a component holds slots when its schema declares any. */
  canHaveChildren: boolean
}

export interface OutlineDropTarget {
  targetId: string
  /** `inside` a component drops into its first slot. */
  position: RelativePosition
}

type FirstSlot = (type: string) => string | null
type Visitor = (id: string, parentId: string, order: number) => void

const DROP_POSITIONS: readonly RelativePosition[] = [
  'before',
  'inside',
  'after',
]
const SYMBOL_LABEL: OutlineLabelKey = { kind: 'symbol' }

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

function firstSlotName(registry: SchemaRegistry, type: string | null) {
  return Object.keys(slotsOf(registry, type))[0] ?? null
}

function firstSlotLookup(registry: SchemaRegistry): FirstSlot {
  const firstSlots = new Map<string, string | null>()
  return (type) =>
    getOrCreate(firstSlots, type, () => firstSlotName(registry, type))
}

function kindOf(type: string): OutlineRowKind {
  return type === NODE_TYPE_SLOT ? 'slot' : 'component'
}

/** The outline view of `nodeId`, whose node type the caller has already read. */
export function outlineNode(
  doc: Pick<Doc, 'tree'>,
  nodeId: string,
  type: string,
): OutlineNode {
  return {
    id: nodeId,
    parentId: doc.tree.getNodeParentFromKey(nodeId),
    kind: kindOf(type),
  }
}

function typedLabel(doc: Doc, nodeId: string, type: string) {
  if (type !== NODE_TYPE_SYMBOL_REF) {
    return ownValue(doc.registry, type)?.displayLabel ?? type
  }
  const symbolId = doc.getSymbolRefId(nodeId)
  return (symbolId && doc.getSymbolName(symbolId)) ?? null
}

export function outlineLabelKey(
  doc: Doc,
  nodeId: string,
  { type, slotName }: OutlineLabelSource,
): OutlineLabelKey {
  if (type === NODE_TYPE_SLOT) {
    return { kind: 'slot', slotName: slotName || 'slot' }
  }
  const text = doc.getNodeName(nodeId) ?? typedLabel(doc, nodeId, type)
  return text === null ? SYMBOL_LABEL : { kind: 'text', text }
}

function walkOutline(
  doc: WalkDoc,
  parentId: string,
  visit: Visitor,
  skipped?: ReadonlySet<string>,
) {
  for (const [order, id] of doc.getChildren(parentId).entries()) {
    if (skipped?.has(id)) continue
    visit(id, parentId, order)
    walkOutline(doc, id, visit, skipped)
  }
}

function slotNameOf(slotId: string) {
  return slotId.slice(slotId.lastIndexOf(':') + 1)
}

function outlineRow(
  doc: Doc,
  firstSlot: FirstSlot,
  id: string,
  parentId: string,
  order: number,
): OutlineRow | null {
  const type = doc.getNodeType(id)
  if (!type) return null
  const isSlot = type === NODE_TYPE_SLOT
  const slotName = isSlot ? slotNameOf(id) : undefined
  return {
    id,
    parentId,
    kind: kindOf(type),
    labelKey: outlineLabelKey(doc, id, { type, slotName }),
    order,
    canHaveChildren: isSlot || firstSlot(type) !== null,
  }
}

/** Every node below the document root, depth first in document order. */
export function outlineRows(doc: Doc): OutlineRow[] {
  const rows: OutlineRow[] = []
  const firstSlot = firstSlotLookup(doc.registry)
  walkOutline(doc, doc.tree.getRootId(), (id, parentId, order) => {
    const row = outlineRow(doc, firstSlot, id, parentId, order)
    if (row) rows.push(row)
  })
  return rows
}

/** Whether `draggedType` (any type when unknown) can go inside `node`; slot-less types are ruled out up front. */
export function canDropInside(
  doc: DropPolicyDoc,
  node: { id: string; type: string | null },
  draggedType: string | null | undefined,
  slotName?: string,
) {
  if (firstSlotName(doc.registry, node.type) === null) return false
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

function dropPositions(doc: Doc, types: readonly string[]) {
  const accepted = new Map<string, boolean>()
  const accepts = (containerId: string) =>
    getOrCreate(accepted, containerId, () =>
      types.every((type) => doc.canDropType(type, containerId, 'inside')),
    )
  const firstSlot = firstSlotLookup(doc.registry)
  const insideContainer = (id: string, type: string) => {
    if (type === NODE_TYPE_SLOT) return id
    const slotName = firstSlot(type)
    return slotName === null ? null : `${id}:${slotName}`
  }

  return (id: string, parentId: string) => {
    const type = doc.getNodeType(id)
    if (!type) return []
    const container = insideContainer(id, type)
    const inside = container !== null && accepts(container)
    const beside = type !== NODE_TYPE_SLOT && accepts(parentId)
    return DROP_POSITIONS.filter((position) =>
      position === 'inside' ? inside : beside,
    )
  }
}

/** Every row position that accepts all of `types` at once, outside the subtrees of `exclude`; none without types. */
export function dropTargetsFor(
  doc: Doc,
  {
    types,
    exclude = [],
  }: { types: readonly string[]; exclude?: readonly string[] },
): OutlineDropTarget[] {
  if (types.length === 0) return []
  const positionsAt = dropPositions(doc, [...new Set(types)])
  const targets: OutlineDropTarget[] = []
  walkOutline(
    doc,
    doc.tree.getRootId(),
    (id, parentId) => {
      for (const position of positionsAt(id, parentId)) {
        targets.push({ targetId: id, position })
      }
    },
    new Set(exclude),
  )
  return targets
}

function movableTypes(
  doc: Pick<Doc, 'getNodeType'>,
  nodeIds: readonly string[],
) {
  const types: string[] = []
  for (const id of nodeIds) {
    const type = doc.getNodeType(id)
    if (!isComponentType(type)) return []
    types.push(type)
  }
  return types
}

/** {@link dropTargetsFor} the nodes `nodeIds`, outside their own subtrees; none when one of them cannot move. */
export function dropTargetsForNodes(doc: Doc, nodeIds: readonly string[]) {
  return dropTargetsFor(doc, {
    types: movableTypes(doc, nodeIds),
    exclude: nodeIds,
  })
}
