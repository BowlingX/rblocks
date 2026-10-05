import * as z from 'zod'

import type { CMSFieldMeta } from './types.js'

import { cms } from './registry.js'
import { unwrapZodSchema, walkZodWrappers } from './schema-utils.js'

/**
 * Which union branch a path belongs to. Only one applies to a stored value,
 * and which one is unknown until the value exists.
 */
export type FieldPathScope =
  | { discriminatorPath: string[]; discriminatorValue: string }
  | { unionPath: string[] }

export interface FieldPathVisit {
  path: string[]
  schema: z.ZodType
  scope?: FieldPathScope
}

function discriminatorValue(
  shape: Record<string, z.ZodType>,
  discriminatorKey: string,
): string | undefined {
  const schema = shape[discriminatorKey]
  if (!schema) return undefined
  const unwrapped = unwrapZodSchema(schema)
  if ('value' in unwrapped && typeof unwrapped.value === 'string') {
    return unwrapped.value
  }
  return undefined
}

function* walkDiscriminatedUnion<T>(
  unwrapped: z.ZodType,
  visit: Walk<T>,
): Generator<T> {
  const def = (
    unwrapped as unknown as {
      _zod: {
        def: { options: z.ZodObject<z.ZodRawShape>[]; discriminator: string }
      }
    }
  )._zod.def
  const key = def.discriminator

  for (const option of def.options) {
    const shape = option.shape as Record<string, z.ZodType>
    const value = discriminatorValue(shape, key)
    const optionScope: FieldPathScope | undefined = value
      ? { discriminatorPath: [...visit.path, key], discriminatorValue: value }
      : undefined

    for (const [child, childSchema] of Object.entries(shape)) {
      if (child === key) continue
      yield* walkFieldPaths({
        ...visit,
        schema: childSchema,
        path: [...visit.path, child],
        visited: new Set(visit.visited),
        scope: optionScope ?? visit.scope,
      })
    }
  }
}

function* walkUnion<T>(unwrapped: z.ZodType, visit: Walk<T>): Generator<T> {
  const options = (
    unwrapped as unknown as { _zod: { def: { options: z.ZodType[] } } }
  )._zod.def.options

  for (const option of options) {
    const unwrappedOption = unwrapZodSchema(option)
    const optionScope =
      'shape' in unwrappedOption && unwrappedOption.shape
        ? ({ unionPath: visit.path } satisfies FieldPathScope)
        : visit.scope
    yield* walkFieldPaths({
      ...visit,
      schema: option,
      visited: new Set(visit.visited),
      scope: optionScope,
    })
  }
}

interface Walk<T> extends FieldPathVisit {
  claim: (visit: FieldPathVisit) => T | null
  visited: Set<z.ZodType>
}

function* walkObject<T>(
  shape: Record<string, z.ZodType>,
  visit: Walk<T>,
): Generator<T> {
  for (const [child, childSchema] of Object.entries(shape)) {
    yield* walkFieldPaths({
      ...visit,
      schema: childSchema,
      path: [...visit.path, child],
    })
  }
}

function* walkChildren<T>(unwrapped: z.ZodType, visit: Walk<T>): Generator<T> {
  if ('shape' in unwrapped && unwrapped.shape) {
    yield* walkObject(unwrapped.shape as Record<string, z.ZodType>, visit)
  } else if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    yield* walkDiscriminatedUnion(unwrapped, visit)
  } else if (unwrapped instanceof z.ZodUnion) {
    yield* walkUnion(unwrapped, visit)
  } else if ('element' in unwrapped && unwrapped.element) {
    yield* walkFieldPaths({
      ...visit,
      schema: unwrapped.element as z.ZodType,
      path: [...visit.path, '*'],
    })
  }
}

function* walkFieldPaths<T>(visit: Walk<T>): Generator<T> {
  const { schema, claim, visited } = visit
  if (visited.has(schema)) return
  visited.add(schema)

  const claimed = claim({ path: visit.path, schema, scope: visit.scope })
  if (claimed !== null) {
    yield claimed
    return
  }

  const unwrapped = unwrapZodSchema(schema)
  if (visited.has(unwrapped) && unwrapped !== schema) return
  visited.add(unwrapped)

  yield* walkChildren(unwrapped, visit)
}

/**
 * Every path `claim` recognises, descending no further wherever it does. An
 * array contributes a `*` segment, standing for any index.
 */
export function collectFieldPaths<T>(
  schema: z.ZodType,
  claim: (visit: FieldPathVisit) => T | null,
  path: string[] = [],
): T[] {
  return [...walkFieldPaths({ schema, claim, path, visited: new Set() })]
}

/**
 * Every field whose wrapper chain carries meta that `select` claims. Searching
 * the whole chain finds a field even when an outer wrapper holds other meta,
 * such as an external field whose resolver input is the field itself.
 */
export function collectMetaFields<T>(
  schema: z.ZodType,
  select: (meta: CMSFieldMeta, visit: FieldPathVisit) => T | null,
  path: string[] = [],
) {
  return collectFieldPaths(
    schema,
    (visit) =>
      walkZodWrappers(visit.schema, (current) => {
        const meta = cms.get(current) as CMSFieldMeta | undefined
        return (meta && select(meta, visit)) ?? undefined
      }).result ?? null,
    path,
  )
}
