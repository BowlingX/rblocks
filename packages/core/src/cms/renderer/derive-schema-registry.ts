import { misfiledEntries } from '#utils/index-by-name.js'

import type { SchemaRegistry } from '../document.js'
import type { ComponentRegistry } from './types.js'

/** Each key names its schema's `type`; keys starting with `$` are reserved for internal nodes. */
export type RegistryKeys<T> = {
  [K in keyof T]: K extends `$${string}`
    ? never
    : T[K] extends { type: infer TType extends string }
      ? string extends TType
        ? T[K]
        : TType extends K
          ? T[K]
          : never
      : T[K]
}

export function assertRegistryKeys<T extends SchemaRegistry>(registry: T) {
  const misfiled = [
    ...misfiledEntries(registry, (schema) => schema.type),
    ...Object.entries(registry).filter(([key]) => key.startsWith('$')),
  ]
  if (misfiled.length > 0) {
    throw new Error(
      `Register each component under its type: ${misfiled.map(([key, { type }]) => `"${key}" holds "${type}"`).join(', ')}; keys starting with "$" are reserved.`,
    )
  }
  return registry
}

export function deriveSchemaRegistry<T extends SchemaRegistry>(
  registry: ComponentRegistry<T>,
) {
  return assertRegistryKeys(
    Object.fromEntries(
      Object.entries(registry).map(([type, entry]) => [type, entry.schema]),
    ) as T,
  )
}
