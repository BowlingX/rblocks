import type * as z from 'zod'

export interface ZodDiscriminatedUnionLike {
  _zod: {
    def: {
      discriminator: string
      options: z.ZodObject<z.ZodRawShape>[]
    }
  }
}

type FieldWithValues = z.ZodType & {
  _zod?: { def?: { values?: unknown[]; entries?: Record<string, unknown> } }
}

export function discriminatorField(
  option: z.ZodObject<z.ZodRawShape>,
  discriminatorKey: string,
) {
  return (option.shape as Record<string, FieldWithValues>)[discriminatorKey]
}

/** Every value one branch matches: a literal carries `values`, an enum carries `entries`. */
export function discriminatorValues(
  option: z.ZodObject<z.ZodRawShape>,
  discriminatorKey: string,
): unknown[] {
  const def = discriminatorField(option, discriminatorKey)?._zod?.def
  return def?.values ?? Object.values(def?.entries ?? {})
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
