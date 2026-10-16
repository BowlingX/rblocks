import type { SlotDef } from '#schema'

import { ownValue } from '#utils/own-value.js'

import { type NodeValues, nodeMapSlotName, nodeMapType } from './node-map.js'
import { NODE_TYPE_SLOT, type SchemaRegistry } from './types.js'

/** The slots components of `type` declare; none for unknown types, slots and symbol references. */
export function slotsOf(
  registry: SchemaRegistry,
  type: string | null,
): Readonly<Record<string, SlotDef>> {
  return ownValue(registry, type)?.slots ?? {}
}

function effectiveSlotName(
  targetType: string,
  validSlots: string[],
  slotName: string | undefined,
) {
  if (validSlots.length === 0) {
    throw new Error(
      slotName
        ? `Component "${targetType}" has no slots, but slot "${slotName}" was specified`
        : `Component "${targetType}" has no slots`,
    )
  }
  if (!slotName) return validSlots[0]
  if (!validSlots.includes(slotName)) {
    throw new Error(
      `Invalid slot "${slotName}" for component "${targetType}". Valid slots: ${validSlots.join(', ')}`,
    )
  }
  return slotName
}

export interface TypeConstraint {
  allowed: string[]
  where: string
}

export interface SlotRulesOptions {
  rootId?: string
  resolveRootConstraint?: () => TypeConstraint | null
}

function slotConstraint(
  values: NodeValues,
  registry: SchemaRegistry,
  parentId: string,
): TypeConstraint | null {
  const parentNode = values.get(parentId)
  if (!parentNode || nodeMapType(parentNode) !== NODE_TYPE_SLOT) return null

  const parentSlotName = nodeMapSlotName(parentNode)
  const ownerNode = values.get(parentId.slice(0, parentId.lastIndexOf(':')))
  if (!parentSlotName || !ownerNode) return null

  const ownerType = nodeMapType(ownerNode)
  const slotDef = ownValue(slotsOf(registry, ownerType), parentSlotName)
  if (!slotDef?.allowedTypes || slotDef.allowedTypes.length === 0) return null

  return {
    allowed: slotDef.allowedTypes.map((s) => s.type),
    where: `in slot "${parentSlotName}" of "${ownerType}"`,
  }
}

function nodeSlotTarget(
  values: NodeValues,
  registry: SchemaRegistry,
  targetId: string,
  slotName: string | undefined,
) {
  const targetNode = values.get(targetId)
  if (!targetNode) throw new Error(`Target node "${targetId}" not found`)

  const targetType = nodeMapType(targetNode)
  if (targetType === NODE_TYPE_SLOT) {
    if (slotName)
      throw new Error(`Cannot specify slotName when target is a slot node`)
    return targetId
  }

  const schema = ownValue(registry, targetType)
  if (!schema) throw new Error(`Schema not found for type "${targetType}"`)

  const validSlots = schema.slots ? Object.keys(schema.slots) : []
  const slotId = `${targetId}:${effectiveSlotName(targetType, validSlots, slotName)}`
  const slotNode = values.get(slotId)
  if (!slotNode || nodeMapType(slotNode) !== NODE_TYPE_SLOT) {
    throw new Error(`Slot "${slotId}" does not exist`)
  }
  return slotId
}

export function createSlotRules(
  values: NodeValues,
  registry: SchemaRegistry,
  options: SlotRulesOptions = {},
) {
  const rootId = options.rootId ?? 'root'

  function resolveConstraint(parentId: string) {
    return parentId === rootId
      ? (options.resolveRootConstraint?.() ?? null)
      : slotConstraint(values, registry, parentId)
  }

  function isChildTypeAllowed(parentId: string, childType: string) {
    const constraint = resolveConstraint(parentId)
    return !constraint || constraint.allowed.includes(childType)
  }

  function validateAllowedType(parentId: string, childType: string) {
    const constraint = resolveConstraint(parentId)
    if (!constraint || constraint.allowed.includes(childType)) return
    throw new Error(
      `Type "${childType}" is not allowed ${constraint.where}. Allowed types: ${constraint.allowed.join(', ')}`,
    )
  }

  function resolveInsideMoveTarget(targetId: string, slotName?: string) {
    if (targetId === rootId) {
      if (slotName) {
        throw new Error(`Cannot specify slotName when target is the root`)
      }
      return rootId
    }

    return nodeSlotTarget(values, registry, targetId, slotName)
  }

  return { isChildTypeAllowed, validateAllowedType, resolveInsideMoveTarget }
}

export type SlotRules = ReturnType<typeof createSlotRules>
