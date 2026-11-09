import type { AssetOverridesMeta } from '@rblocks/core/schema/meta'

import { keepNumberBounds } from '@rblocks/core/schema'
import * as z from 'zod'

export interface OverridableConstraint {
  /** Dot paths of the asset metadata keys `metadata` may override on an image placed here. */
  keys: readonly string[]
  /** JSON Schema of `metadata`: every key optional, nothing else allowed. */
  schema: unknown
  /** Checks a `metadata` override against the field's zod schema; a function, so it never reaches the wire. */
  validate?: (metadata: unknown) => boolean
}

/** The wire form of a field's overrides beside the validation the wire cannot carry. */
export function overridableConstraint(
  overrides: AssetOverridesMeta | undefined,
) {
  if (!overrides) return {}
  const overridable: OverridableConstraint = {
    keys: overrides.keys,
    schema: z.toJSONSchema(overrides.schema as z.ZodObject, {
      io: 'input',
      override: keepNumberBounds,
    }),
    validate: (metadata) => overrides.schema.safeParse(metadata).success,
  }
  return { overridable }
}

export function metadataProblem(
  metadata: unknown,
  overridable: OverridableConstraint | undefined,
) {
  if (metadata == null) return null
  if (!overridable?.validate) {
    return 'this field declares no `overridable` keys, so an asset cannot carry `metadata`'
  }
  if (overridable.validate(metadata)) return null
  return `\`metadata\` may only override ${overridable.keys.map((key) => `\`${key}\``).join(', ')}, each with a value its schema accepts`
}
