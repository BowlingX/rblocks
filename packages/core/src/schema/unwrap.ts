import * as z from 'zod'

import { keepNumberBounds } from './json-schema.js'

export function walkZodWrappers<T>(
  schema: z.ZodType,
  visitor: (current: z.ZodType) => T | undefined,
) {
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
      current instanceof z.ZodPrefault ||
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

/** The field's `label`, kept as zod meta `title` on the field or a wrapper. */
export function getFieldTitle(schema: z.ZodType) {
  return walkZodWrappers(schema, (current) => {
    const title = current.meta()?.['title']
    return typeof title === 'string' ? title : undefined
  }).result
}

const unwrapCache = new WeakMap<z.ZodType, z.ZodType>()

export function unwrapZodSchema(schema: z.ZodType) {
  if (unwrapCache.has(schema)) {
    return unwrapCache.get(schema)!
  }

  const { innermost } = walkZodWrappers(schema, () => {})
  unwrapCache.set(schema, innermost)
  return innermost
}

export function unwrappedDef(schema: z.ZodType) {
  return unwrapZodSchema(schema)._zod.def as {
    type: string
    format?: string
    values?: readonly unknown[]
  }
}

/** A string schema without a format, however wrapped. */
export function isPlainStringSchema(schema: z.ZodType) {
  const def = unwrappedDef(schema)
  return def.type === 'string' && def.format === undefined
}

/** The values a literal or enum schema matches; empty for anything else. */
export function literalValues(schema: z.ZodType | undefined): unknown[] {
  if (!schema) return []
  const def = unwrapZodSchema(schema)._zod.def as {
    values?: unknown[]
    entries?: Record<string, unknown>
  }
  return def.values ?? Object.values(def.entries ?? {})
}

export function getArrayElementSchema(schema: z.ZodType | undefined) {
  if (!schema) return
  const unwrapped = unwrapZodSchema(schema)
  if ('element' in unwrapped && unwrapped.element) {
    return unwrapped.element as z.ZodType
  }
}

export interface NumericConstraints {
  min?: number
  max?: number
  step?: number
}

/**
 * Extracts `min`/`max`/`step` from a number field's own checks
 * (`.min()`/`.max()`/`.multipleOf()`), the same constraints the form widgets
 * enforce through the generated JSON Schema.
 */
export function getNumericConstraints(schema: z.ZodType | null | undefined) {
  if (!schema) return {}
  const unwrapped = unwrapZodSchema(schema)
  if (!(unwrapped instanceof z.ZodNumber)) return {}
  const json = z.toJSONSchema(unwrapped, { override: keepNumberBounds }) as {
    minimum?: number
    maximum?: number
    multipleOf?: number
  }
  return { min: json.minimum, max: json.maximum, step: json.multipleOf }
}

/** Values attached to zod schemas outside their meta; `get` looks through wrappers. */
export function schemaSideStore<T>() {
  const values = new WeakMap<z.ZodType, T>()
  return {
    set<S extends z.ZodType>(schema: S, value: T) {
      values.set(schema, value)
      return schema
    },
    get: (schema: z.ZodType) =>
      walkZodWrappers(schema, (current) => values.get(current)).result,
  }
}
