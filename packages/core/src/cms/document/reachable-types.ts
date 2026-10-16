import type { DocumentTypeRegistry } from '#schema'

import { ownValue } from '#utils/own-value.js'

import type { SchemaRegistry } from './types.js'

import { slotsOf } from './slot-rules.js'

/** Root `allowedTypes` of a document type as type strings. Null when the type is unknown or unrestricted. */
export function resolveRootAllowedTypes(
  registry: DocumentTypeRegistry | undefined,
  docType: string | null,
) {
  const allowed = ownValue(registry, docType)?.allowedTypes
  if (!allowed || allowed.length === 0) return null
  return allowed.map((t) => t.type)
}

/**
 * Component types placeable anywhere in a document: allowed at the root, or
 * transitively allowed through a slot of a reachable component. A `null` root
 * list and a reachable slot without `allowedTypes` both mean unrestricted.
 */
export function reachableComponentTypes(
  registry: SchemaRegistry,
  rootAllowedTypes: readonly string[] | null,
): ReadonlySet<string> {
  if (!rootAllowedTypes) return new Set(Object.keys(registry))

  const reachable = new Set<string>()
  const queue: string[] = []

  const enqueue = (type: string) => {
    if (!ownValue(registry, type) || reachable.has(type)) return
    reachable.add(type)
    queue.push(type)
  }

  for (const type of rootAllowedTypes) enqueue(type)

  while (queue.length > 0) {
    for (const slot of Object.values(slotsOf(registry, queue.pop()!))) {
      if (!slot.allowedTypes || slot.allowedTypes.length === 0) {
        return new Set(Object.keys(registry))
      }
      for (const allowed of slot.allowedTypes) enqueue(allowed.type)
    }
  }

  return reachable
}
