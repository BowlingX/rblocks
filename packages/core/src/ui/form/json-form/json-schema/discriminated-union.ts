import type { z } from 'zod'

export interface ZodDiscriminatedUnionLike {
  _zod: {
    def: {
      discriminator: string
      options: z.ZodObject<z.ZodRawShape>[]
    }
  }
}

type FieldWithValues = z.ZodType & {
  _zod?: { def?: { values?: unknown[] } }
}

export function discriminatorField(
  option: z.ZodObject<z.ZodRawShape>,
  discriminatorKey: string,
): FieldWithValues | undefined {
  return (option.shape as Record<string, FieldWithValues>)[discriminatorKey]
}

export function discriminatorValue(
  option: z.ZodObject<z.ZodRawShape>,
  discriminatorKey: string,
): unknown {
  return discriminatorField(option, discriminatorKey)?._zod?.def?.values?.[0]
}
