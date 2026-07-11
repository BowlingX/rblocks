import { type NodeValues, nodeMapSlotName, nodeMapType } from './node-map.js'
import { NODE_TYPE_SLOT, type SchemaRegistry } from './types.js'

function effectiveSlotName(
  targetType: string,
  validSlots: string[],
  slotName: string | undefined,
) {
  if (validSlots.length === 0) {
    if (slotName) {
      throw new Error(
        `Component "${targetType}" has no slots, but slot "${slotName}" was specified`,
      )
    }
    return
  }
  if (!slotName) return validSlots[0]
  if (!validSlots.includes(slotName)) {
    throw new Error(
      `Invalid slot "${slotName}" for component "${targetType}". Valid slots: ${validSlots.join(', ')}`,
    )
  }
  return slotName
}

export function createSlotRules(values: NodeValues, registry: SchemaRegistry) {
  function resolveSlotConstraint(parentId: string) {
    const parentNode = values.get(parentId)
    if (!parentNode) return null
    if (nodeMapType(parentNode) !== NODE_TYPE_SLOT) return null

    const parentSlotName = nodeMapSlotName(parentNode)
    if (!parentSlotName) return null

    const ownerNodeId = parentId.slice(0, parentId.lastIndexOf(':'))
    const ownerNode = values.get(ownerNodeId)
    if (!ownerNode) return null

    const ownerType = nodeMapType(ownerNode)
    const slotDef = registry[ownerType]?.slots?.[parentSlotName]
    if (!slotDef?.allowedTypes || slotDef.allowedTypes.length === 0) return null

    return {
      ownerType,
      slotName: parentSlotName,
      allowed: slotDef.allowedTypes.map((s) => s.type),
    }
  }

  function isChildTypeAllowed(parentId: string, childType: string) {
    const constraint = resolveSlotConstraint(parentId)
    return !constraint || constraint.allowed.includes(childType)
  }

  function validateAllowedType(parentId: string, childType: string) {
    const constraint = resolveSlotConstraint(parentId)
    if (constraint && !constraint.allowed.includes(childType)) {
      throw new Error(
        `Type "${childType}" is not allowed in slot "${constraint.slotName}" of "${constraint.ownerType}". Allowed types: ${constraint.allowed.join(', ')}`,
      )
    }
  }

  function resolveInsideMoveTarget(targetId: string, slotName?: string) {
    const targetNode = values.get(targetId)
    if (!targetNode) throw new Error(`Target node "${targetId}" not found`)

    const targetType = nodeMapType(targetNode)
    if (targetType === NODE_TYPE_SLOT) {
      if (slotName)
        throw new Error(`Cannot specify slotName when target is a slot node`)
      return targetId
    }

    const schema = registry[targetType]
    if (!schema) throw new Error(`Schema not found for type "${targetType}"`)

    const validSlots = schema.slots ? Object.keys(schema.slots) : []
    const slot = effectiveSlotName(targetType, validSlots, slotName)

    return slot ? `${targetId}:${slot}` : targetId
  }

  return { isChildTypeAllowed, validateAllowedType, resolveInsideMoveTarget }
}

export type SlotRules = ReturnType<typeof createSlotRules>
