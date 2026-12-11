import {
  type PageDocument,
  reachableComponentTypes,
  type SchemaRegistry,
} from '@rblocks/core/cms'
import {
  insertNodeCommand,
  isSelectableNode,
  placementFor,
} from '@rblocks/core/cms/document.js'
import { slotsOf } from '@rblocks/core/internal/cms/document/slot-rules.js'
import {
  canInsertAnyAt,
  typesInsertableAt,
} from '@rblocks/core/internal/editor/insert/insert-placement.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { Graphic, InsertOption, InsertPlace, NodeTarget } from '#protocol'
import type { SelectionStore } from '#selection'

import { graphicOf } from '#render'
import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

import { coreTarget } from './node-edits.js'

type Doc = PageDocument<SchemaRegistry>

const icons = new WeakMap<
  SchemaRegistry,
  Map<string, Promise<Graphic | null>>
>()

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

function iconOf(registry: SchemaRegistry, type: string) {
  const icon = ownValue(registry, type)?.treeIcon
  if (icon == null) return null
  const drawn =
    icons.get(registry) ?? new Map<string, Promise<Graphic | null>>()
  icons.set(registry, drawn)
  let graphic = drawn.get(type)
  if (!graphic) {
    graphic = graphicOf(icon).catch(() => null)
    drawn.set(type, graphic)
  }
  return graphic
}

async function optionOf(
  doc: Doc,
  type: string,
  disabled: boolean,
): Promise<InsertOption> {
  const schema = ownValue(doc.registry, type)
  return {
    type,
    label: schema?.displayLabel || type,
    category: schema?.category || null,
    icon: await iconOf(doc.registry, type),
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
  const beside = !canInsertAnyAt(doc, { nodeId, position: 'after' }, reachable)
  const slots = Object.entries(slotsOf(doc.registry, doc.getNodeType(nodeId)))
  return [
    {
      target: { targetId: nodeId, position: 'before' },
      slot: null,
      disabled: beside,
    },
    {
      target: { targetId: nodeId, position: 'after' },
      slot: null,
      disabled: beside,
    },
    ...slots.map(([slotName, slot]) => ({
      target: {
        targetId: `${nodeId}:${slotName}`,
        position: 'inside' as const,
      },
      slot: slot.label ?? slotName,
      disabled: !canInsertAnyAt(
        doc,
        { nodeId, position: 'inside', slotName },
        reachable,
      ),
    })),
  ]
}

function refuse(code: 'not_found' | 'rejected', message: string): never {
  throw new BridgeError({ code, message })
}

function isGone(doc: Doc, { targetId }: NodeTarget) {
  return targetId !== 'root' && doc.getNodeType(targetId) === null
}

/** Adds a component of `type` as one undo step at `target`, or by the selection without one, and selects it; throws `not_found` for a type the site lacks or a target that is gone, and `rejected` where nothing takes it. */
export function insertNode(
  doc: Doc,
  selection: SelectionStore,
  type: string,
  target: NodeTarget | null,
) {
  if (!ownValue(doc.registry, type)) refuse('not_found', `No component ${type}`)
  if (target && isGone(doc, target)) {
    refuse('not_found', `No node ${target.targetId}`)
  }
  const placement = target
    ? coreTarget(target)
    : selectionPlacement(doc, selection.getState().nodeIds, type)
  if (
    !placement ||
    !doc.canDropType(type, placement.nodeId, placement.position)
  ) {
    refuse('rejected', `Nothing takes ${type} there`)
  }
  const nodeId = insertNodeCommand(doc, type, placement)
  selectNodes(selection, [nodeId])
  return { nodeId }
}
