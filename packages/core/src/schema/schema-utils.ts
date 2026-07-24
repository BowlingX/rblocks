import { z } from 'zod'

import type { CMSFieldMeta } from './types.js'

import { cms } from './registry.js'

export function walkZodWrappers<T>(
  schema: z.ZodType,
  visitor: (current: z.ZodType) => T | undefined,
): { result: T | undefined; innermost: z.ZodType } {
  let current: z.ZodType = schema
  const visited = new Set<z.ZodType>()

  while (current && !visited.has(current)) {
    visited.add(current)

    const result = visitor(current)
    if (result !== undefined) {
      return { result, innermost: current }
    }

    let next: z.ZodType = current

    if (
      current instanceof z.ZodDefault ||
      current instanceof z.ZodOptional ||
      current instanceof z.ZodNullable ||
      current instanceof z.ZodLazy ||
      current instanceof z.ZodCatch ||
      current instanceof z.ZodReadonly
    ) {
      next = current.unwrap() as z.ZodType
    } else if (current instanceof z.ZodPipe) {
      const def = current.def as unknown as { in?: z.ZodType }
      if (def.in instanceof z.ZodType) {
        next = def.in
      }
    }

    if (next === current) break
    current = next
  }

  return { result: undefined, innermost: current }
}

const fieldMetaCache = new WeakMap<z.ZodType, CMSFieldMeta | undefined>()
const unwrapCache = new WeakMap<z.ZodType, z.ZodType>()

export function unwrapZodSchema(schema: z.ZodType): z.ZodType {
  if (unwrapCache.has(schema)) {
    return unwrapCache.get(schema)!
  }

  const { innermost } = walkZodWrappers(schema, () => {})
  unwrapCache.set(schema, innermost)
  return innermost
}

export function getFieldMeta(schema: z.ZodType): CMSFieldMeta | undefined {
  if (fieldMetaCache.has(schema)) {
    return fieldMetaCache.get(schema)
  }

  const { result } = walkZodWrappers(schema, (current) => {
    const meta = cms.get(current)
    return meta ? (meta as CMSFieldMeta) : undefined
  })

  fieldMetaCache.set(schema, result)
  return result
}

export function getSchemaAtPath(schema: z.ZodType, path: string | string[]) {
  const parts = Array.isArray(path) ? path : path.split('.')
  let current: z.ZodType = schema

  for (const part of parts) {
    const unwrapped = unwrapZodSchema(current)

    if ('shape' in unwrapped && unwrapped.shape) {
      const shape = unwrapped.shape as Record<string, z.ZodType>
      if (part in shape) {
        current = shape[part]!
      } else {
        return null
      }
    } else if (unwrapped instanceof z.ZodDiscriminatedUnion) {
      const def = (
        unwrapped as unknown as {
          _zod: {
            def: {
              options: z.ZodObject<z.ZodRawShape>[]
            }
          }
        }
      )._zod.def
      let found: z.ZodType | null = null
      for (const option of def.options) {
        const shape = option.shape as Record<string, z.ZodType>
        if (part in shape) {
          found = shape[part]!
          break
        }
      }
      if (!found) return null
      current = found
    } else if ('element' in unwrapped && unwrapped.element) {
      const index = Number.parseInt(part, 10)
      if (Number.isNaN(index)) return null
      current = unwrapped.element as z.ZodType
    } else {
      return null
    }
  }

  return current
}

export function isOptionalOrNullable(schema: z.ZodType) {
  // oxlint-disable-next-line unicorn/no-useless-undefined
  return schema.safeParse(undefined).success || schema.safeParse(null).success
}

export function resolveStructuralDefault(
  fieldSchema: z.ZodType,
): unknown | undefined {
  const unwrapped = unwrapZodSchema(fieldSchema)

  if (unwrapped instanceof z.ZodArray) {
    return []
  }

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    const options = unwrapped.options as z.ZodObject<z.ZodRawShape>[]
    if (options.length > 0) {
      return resolveStructuralDefault(options[0]!)
    }
  }

  if (unwrapped instanceof z.ZodUnion) {
    const options = (unwrapped as z.ZodUnion<[z.ZodType, ...z.ZodType[]]>)
      .options as z.ZodType[]
    if (options.length > 0) {
      return resolveStructuralDefault(options[0]!)
    }
  }

  if (unwrapped instanceof z.ZodObject) {
    const shape = unwrapped.shape as Record<string, z.ZodType>
    const obj: Record<string, unknown> = {}
    for (const [key, inner] of Object.entries(shape)) {
      if (isOptionalOrNullable(inner)) continue
      const val = resolveStructuralDefault(inner)
      if (val !== undefined) obj[key] = val
    }
    return obj
  }

  if (unwrapped instanceof z.ZodLiteral) {
    return unwrapped.value
  }

  return undefined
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

export function getFieldMetaAtPath(
  schema: z.ZodType,
  path: string | string[],
): CMSFieldMeta | undefined {
  const fieldSchema = getSchemaAtPath(schema, path)
  return fieldSchema ? getFieldMeta(fieldSchema) : undefined
}

export function getFieldSchemaAtPath(
  schema: z.ZodType,
  path: string[],
): z.ZodType | undefined {
  return getSchemaAtPath(schema, path) ?? undefined
}

export interface NumericConstraints {
  min?: number
  max?: number
  step?: number
}

/**
 * Extracts `min`/`max`/`step` from a number field's own checks
 * (`.min()`/`.max()`/`.multipleOf()`) — the same constraints the form widgets
 * enforce through the generated JSON Schema.
 */
export function getNumericConstraints(
  schema: z.ZodType | null | undefined,
): NumericConstraints {
  if (!schema) return {}
  const unwrapped = unwrapZodSchema(schema)
  if (!(unwrapped instanceof z.ZodNumber)) return {}
  const json = z.toJSONSchema(unwrapped) as {
    minimum?: number
    maximum?: number
    multipleOf?: number
  }
  return { min: json.minimum, max: json.maximum, step: json.multipleOf }
}

export function getArrayElementSchema(
  schema: z.ZodType | undefined,
): z.ZodType | undefined {
  if (!schema) return undefined
  const unwrapped = unwrapZodSchema(schema)
  if ('element' in unwrapped && unwrapped.element) {
    return unwrapped.element as z.ZodType
  }
  return undefined
}
