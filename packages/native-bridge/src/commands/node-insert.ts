import {
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  reachableComponentTypes,
  type SchemaRegistry,
} from '@rblocks/core/cms'
import {
  dropTargetsFor,
  insertNodeCommand,
  insertSymbolCommand,
  isSelectableNode,
  placementFor,
} from '@rblocks/core/cms/document.js'
import { slotsOf } from '@rblocks/core/internal/cms/document/slot-rules.js'
import {
  canInsertAnyAt,
  typesInsertableAt,
} from '@rblocks/core/internal/editor/insert/insert-placement.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type {
  InsertContent,
  InsertOption,
  InsertPlace,
  NodeTarget,
} from '#protocol'
import type { SelectionStore } from '#selection'

import { graphicOf } from '#render'
import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

import { coreTarget } from './node-edits.js'

type Doc = PageDocument<SchemaRegistry>

function reachableIn(doc: Doc) {
  const allowed = doc.getRootAllowedTypes()
  return allowed && reachableComponentTypes(doc.registry, allowed)
}

/** Where a component of `type` goes without a target: into the first slot of the last selected component that takes it, else after that component, or at the end of the root without a selection; null where nothing takes it. */
function selectionPlacement(
  doc: Doc,
  selected: readonly string[],
  type: string,
) {
  const last = selected.at(-1)
  const anchor = last !== undefined && isSelectableNode(doc, last) ? last : null
  return placementFor(doc, type, anchor, ['inside', 'after'])
}

/** The node type `content` becomes in the document. */
function nodeTypeOf(content: InsertContent) {
  return content.kind === 'symbol' ? NODE_TYPE_SYMBOL_REF : content.type
}

/** Whether the document can hold `content`: a component the site has and the root can reach, or any symbol but the one it is itself. */
function holds(doc: Doc, content: InsertContent) {
  if (content.kind === 'symbol') return content.symbolId !== doc.documentId
  const { type } = content
  const reachable = reachableIn(doc)
  return (
    ownValue(doc.registry, type) !== undefined &&
    (!reachable || reachable.has(type))
  )
}

/** Tells which targets take `content`: `node.insert` adds it there. */
export function insertRule(doc: Doc, content: InsertContent) {
  const held = holds(doc, content)
  const type = nodeTypeOf(content)
  return ({ targetId, position }: NodeTarget) =>
    held && doc.canDropType(type, targetId, position)
}

/** The document root as a target, which the outline's rows leave out. */
export const ROOT_TARGET: NodeTarget = { targetId: 'root', position: 'inside' }

/** Every target that takes `content`: the document root first, then the outline's rows in order. */
export function insertTargets(doc: Doc, content: InsertContent): NodeTarget[] {
  if (!holds(doc, content)) return []
  const type = nodeTypeOf(content)
  const rows = dropTargetsFor(doc, { types: [type] })
  return doc.canDropType(type, 'root', 'inside') ? [ROOT_TARGET, ...rows] : rows
}

/** Where `content` goes: at `target` where it fits, or by the selection without one; null where nothing takes it. */
function placementOf(
  doc: Doc,
  selected: readonly string[],
  content: InsertContent,
  target: NodeTarget | null,
) {
  if (target) {
    return insertRule(doc, content)(target) ? coreTarget(target) : null
  }
  return holds(doc, content)
    ? selectionPlacement(doc, selected, nodeTypeOf(content))
    : null
}

async function optionOf(
  doc: Doc,
  type: string,
  disabled: boolean,
): Promise<InsertOption> {
  const schema = ownValue(doc.registry, type)
  const icon = schema?.treeIcon
  return {
    type,
    label: schema?.displayLabel || type,
    category: schema?.category || null,
    icon: icon == null ? null : await graphicOf(icon).catch(() => null),
    disabled,
  }
}

/** The components that fit `target` in the registry's order; without one every component the document can hold, disabled where the selection places none. */
export function insertOptions(
  doc: Doc,
  selected: readonly string[],
  target: NodeTarget | null,
) {
  const reachable = reachableIn(doc)
  if (target) {
    const fitting = typesInsertableAt(doc, coreTarget(target), reachable)
    return Promise.all(fitting.map((type) => optionOf(doc, type, false)))
  }
  const types = Object.keys(doc.registry).filter(
    (type) => !reachable || reachable.has(type),
  )
  return Promise.all(
    types.map((type) =>
      optionOf(doc, type, selectionPlacement(doc, selected, type) === null),
    ),
  )
}

/** Whether any component can be added after the component `nodeId`. */
export function insertsAfter(doc: Doc, nodeId: string) {
  return canInsertAnyAt(doc, { nodeId, position: 'after' }, reachableIn(doc))
}

/** Where a component can be added for one component: before it, after it and inside each of its slots; none for several nodes or none. */
export function insertPlaces(
  doc: Doc,
  nodeIds: readonly string[],
): InsertPlace[] {
  const [nodeId] = nodeIds
  if (nodeId === undefined || nodeIds.length > 1) return []
  const reachable = reachableIn(doc)
  const place = (target: NodeTarget, slot: string | null): InsertPlace => ({
    target,
    slot,
    disabled: !canInsertAnyAt(doc, coreTarget(target), reachable),
  })
  const slots = Object.entries(slotsOf(doc.registry, doc.getNodeType(nodeId)))
  return [
    place({ targetId: nodeId, position: 'before' }, null),
    place({ targetId: nodeId, position: 'after' }, null),
    ...slots.map(([slotName, slot]) =>
      place(
        { targetId: `${nodeId}:${slotName}`, position: 'inside' },
        slot.label ?? slotName,
      ),
    ),
  ]
}

function refuse(code: 'not_found' | 'rejected', message: string): never {
  throw new BridgeError({ code, message })
}

function isGone(doc: Doc, { targetId }: NodeTarget) {
  return targetId !== 'root' && doc.getNodeType(targetId) === null
}

function addContent(
  doc: Doc,
  content: InsertContent,
  placement: ReturnType<typeof coreTarget>,
) {
  return content.kind === 'symbol'
    ? insertSymbolCommand(doc, content, placement)
    : insertNodeCommand(doc, content.type, placement)
}

/** Adds `content` as one undo step at `target`, or by the selection without one, and selects it; throws `not_found` for a component the site lacks or a target that is gone, and `rejected` where nothing takes it. */
export function insertNode(
  doc: Doc,
  selection: SelectionStore,
  content: InsertContent,
  target: NodeTarget | null,
) {
  if (content.kind === 'component' && !ownValue(doc.registry, content.type)) {
    refuse('not_found', `No component ${content.type}`)
  }
  if (target && isGone(doc, target)) {
    refuse('not_found', `No node ${target.targetId}`)
  }
  const placement = placementOf(
    doc,
    selection.getState().nodeIds,
    content,
    target,
  )
  if (!placement) {
    refuse('rejected', `Nothing takes the ${content.kind} there`)
  }
  const nodeId = addContent(doc, content, placement)
  selectNodes(selection, [nodeId])
  return { nodeId }
}
