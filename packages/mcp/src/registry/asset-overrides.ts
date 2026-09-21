import type { AssetOverridesMeta } from '@rblocks/core/schema/meta'

import { z } from 'zod'

export interface OverridableConstraint {
  /** Dot paths of the asset metadata keys `metadata` may override on an image placed here. */
  keys: readonly string[]
  /** JSON Schema of `metadata`: every key optional, nothing else allowed. */
  schema: unknown
}

const stamped = new WeakMap<object, AssetOverridesMeta>()

/** The wire form of a field's overrides; the zod schema stays reachable through the constraint for validation. */
export function overridableConstraint(
  overrides: AssetOverridesMeta | undefined,
) {
  if (!overrides) return {}
  const overridable = {
    keys: overrides.keys,
    schema: z.toJSONSchema(overrides.schema as z.ZodType, { io: 'input' }),
  }
  stamped.set(overridable, overrides)
  return { overridable }
}

export function metadataProblem(
  metadata: unknown,
  overridable: OverridableConstraint | undefined,
) {
  if (metadata == null) return null
  const overrides = overridable && stamped.get(overridable)
  if (!overrides) {
    return 'this field declares no `overridable` keys, so an asset cannot carry `metadata`'
  }
  if (overrides.schema.safeParse(metadata).success) return null
  return `\`metadata\` may only override ${overrides.keys.map((key) => `\`${key}\``).join(', ')}, each with a value its schema accepts`
}
