import type * as z from 'zod'

import { literalValues } from '#schema/schema-utils.js'

export interface ZodDiscriminatedUnionLike {
  _zod: {
    def: {
      discriminator: string
      options: z.ZodObject<z.ZodRawShape>[]
    }
  }
}

/** Every value one branch matches: a literal carries `values`, an enum carries `entries`. */
export function discriminatorValues(
  option: z.ZodObject<z.ZodRawShape>,
  discriminatorKey: string,
) {
  return literalValues(
    (option.shape as Record<string, z.ZodType>)[discriminatorKey],
  )
}

/** Emitted as `{ type: 'boolean' }`, so it takes a switch rather than an enum control. */
export function hasBooleanDiscriminator(
  options: z.ZodObject<z.ZodRawShape>[],
  discriminatorKey: string,
) {
  const first = options[0]
  if (!first) return false
  return typeof discriminatorValues(first, discriminatorKey)[0] === 'boolean'
}
