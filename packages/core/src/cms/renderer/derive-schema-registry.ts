import type { SchemaRegistry } from '../document.js'
import type { ComponentRegistry } from './types.js'

export function deriveSchemaRegistry<T extends SchemaRegistry>(
  registry: ComponentRegistry<T>,
) {
  return Object.fromEntries(
    Object.entries(registry).map(([type, entry]) => [type, entry.schema]),
  ) as T
}
