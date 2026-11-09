import { isPlainObject } from 'es-toolkit'
import * as z from 'zod'

import { getFieldMeta } from './field-meta.js'
import { intersectionSides } from './json-schema.js'
import { unwrapZodSchema } from './unwrap.js'

export function isOptionalOrNullable(schema: z.ZodType) {
  return [undefined, null].some((value) => schema.safeParse(value).success)
}

function objectDefault(shape: Record<string, z.ZodType>) {
  const obj: Record<string, unknown> = {}
  for (const [key, inner] of Object.entries(shape)) {
    if (isOptionalOrNullable(inner)) continue
    const val = resolveStructuralDefault(inner)
    if (val !== undefined) obj[key] = val
  }
  return obj
}

export function resolveStructuralDefault(fieldSchema: z.ZodType): unknown {
  const unwrapped = unwrapZodSchema(fieldSchema)
  if (unwrapped instanceof z.ZodArray) return []
  if (unwrapped instanceof z.ZodRecord) return {}
  if (
    unwrapped instanceof z.ZodDiscriminatedUnion ||
    unwrapped instanceof z.ZodUnion
  ) {
    const [first] = unwrapped.options as z.ZodType[]
    if (first) return resolveStructuralDefault(first)
  }
  if (unwrapped instanceof z.ZodObject) {
    return objectDefault(unwrapped.shape as Record<string, z.ZodType>)
  }
  if (unwrapped instanceof z.ZodIntersection) {
    const sides = intersectionSides(unwrapped).map((side) =>
      resolveStructuralDefault(side),
    )
    if (sides.every((side) => isPlainObject(side)))
      return Object.assign({}, ...sides)
  }
  if (unwrapped instanceof z.ZodLiteral) return unwrapped.value
}

export function resolveStructuralDefaults(
  shape: Record<string, z.ZodType>,
  target: Record<string, unknown>,
) {
  for (const [key, fieldSchema] of Object.entries(shape)) {
    if (key in target) continue

    const meta = getFieldMeta(fieldSchema)
    if (meta?.yjs) continue
    if (isOptionalOrNullable(fieldSchema)) continue

    const val = resolveStructuralDefault(fieldSchema)
    if (val !== undefined) target[key] = val
  }
}
