import { z } from 'zod'
import { cms } from './registry'
import type { CMSFieldMeta } from './types'

export function walkZodWrappers<T>(
  schema: z.ZodTypeAny,
  visitor: (current: z.ZodTypeAny) => T | undefined,
): { result: T | undefined; innermost: z.ZodTypeAny } {
  let current: z.ZodTypeAny = schema
  const visited = new Set<z.ZodTypeAny>()

  while (current && !visited.has(current)) {
    visited.add(current)

    const result = visitor(current)
    if (result !== undefined) {
      return { result, innermost: current }
    }

    let next: z.ZodTypeAny = current

    if (
      current instanceof z.ZodDefault ||
      current instanceof z.ZodOptional ||
      current instanceof z.ZodNullable ||
      current instanceof z.ZodLazy ||
      current instanceof z.ZodCatch ||
      current instanceof z.ZodReadonly
    ) {
      next = current.unwrap() as z.ZodTypeAny
    } else if (current instanceof z.ZodPipe) {
      const def = current.def as unknown as { in?: z.ZodTypeAny }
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
const unwrapCache = new WeakMap<z.ZodTypeAny, z.ZodTypeAny>()

export function unwrapZodSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  if (unwrapCache.has(schema)) {
    // biome-ignore lint/style/noNonNullAssertion: checked
    return unwrapCache.get(schema)!
  }

  const { innermost } = walkZodWrappers(schema, () => undefined)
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

export function getSchemaAtPath(schema: z.ZodTypeAny, path: string | string[]) {
  const parts = Array.isArray(path) ? path : path.split('.')
  let current: z.ZodTypeAny = schema

  for (const part of parts) {
    const unwrapped = unwrapZodSchema(current)

    if ('shape' in unwrapped && unwrapped.shape) {
      const shape = unwrapped.shape as Record<string, z.ZodTypeAny>
      if (part in shape) {
        current = shape[part]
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
      let found: z.ZodTypeAny | null = null
      for (const option of def.options) {
        const shape = option.shape as Record<string, z.ZodTypeAny>
        if (part in shape) {
          found = shape[part]
          break
        }
      }
      if (!found) return null
      current = found
    } else if ('element' in unwrapped && unwrapped.element) {
      const index = Number.parseInt(part, 10)
      if (Number.isNaN(index)) return null
      current = unwrapped.element as z.ZodTypeAny
    } else {
      return null
    }
  }

  return current
}

export function getFieldMetaAtPath(
  schema: z.ZodTypeAny,
  path: string | string[],
): CMSFieldMeta | undefined {
  const fieldSchema = getSchemaAtPath(schema, path)
  return fieldSchema ? getFieldMeta(fieldSchema) : undefined
}
