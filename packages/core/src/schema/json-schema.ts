import * as z from 'zod'

type OverrideContext = Parameters<
  NonNullable<z.core.ToJSONSchemaParams['override']>
>[0]

interface BoundCheckDef {
  check: string
  value?: unknown
  inclusive?: boolean
}

/** A `z.toJSONSchema` override that keeps a number's inclusive bounds, which a later `.int()` widens to the safe-integer range. */
export function keepNumberBounds({ zodSchema, jsonSchema }: OverrideContext) {
  if (!(zodSchema instanceof z.ZodNumber)) return
  for (const check of zodSchema._zod.def.checks ?? []) {
    const def = check._zod.def as BoundCheckDef
    if (!def.inclusive || typeof def.value !== 'number') continue
    if (def.check === 'greater_than') {
      jsonSchema.minimum = Math.max(jsonSchema.minimum ?? -Infinity, def.value)
    } else if (def.check === 'less_than') {
      jsonSchema.maximum = Math.min(jsonSchema.maximum ?? Infinity, def.value)
    }
  }
}

/** The two schemas an `.and()` combines; empty for any other schema. */
export function intersectionSides(schema: z.ZodType): z.ZodType[] {
  if (!(schema instanceof z.ZodIntersection)) return []
  const { left, right } = schema._zod.def
  return [left as z.ZodType, right as z.ZodType]
}
