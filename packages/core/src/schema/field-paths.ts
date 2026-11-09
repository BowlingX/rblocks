import * as z from 'zod'

import { REFERENCE_CONTROLS } from '#fields/reference-controls.js'
import { isPrototypeKey } from '#utils/set-path'

import type { CMSFieldMeta, CMSFieldMetaWithControl } from './types.js'

import { intersectionSides } from './json-schema.js'
import { cms } from './registry.js'
import { optionsOf } from './schema-at-path.js'
import { literalValues, unwrapZodSchema, walkZodWrappers } from './unwrap.js'

type BranchValue = string | number | boolean | null

/**
 * A union option on the way to a path. A discriminated option holds while the
 * value at `path` + `key` is one of `values`; a plain union option, without
 * `values`, while that member holds a value.
 */
export interface FieldPathBranch {
  path: string[]
  key: string
  values?: readonly BranchValue[]
}

export interface FieldPathVisit {
  path: string[]
  schema: z.ZodType
  branches: readonly FieldPathBranch[]
}

/** The unions a field sits in. */
export interface UnionScope {
  /** Every union option on the way to the field. */
  branches?: readonly FieldPathBranch[]
}

export const unionScopeOf = ({ branches }: FieldPathVisit) =>
  branches.length > 0 ? { branches } : {}

function childPath(path: string[], key: string) {
  if (key.includes('.') || key === '*' || isPrototypeKey(key)) {
    throw new Error(
      `Field "${[...path, key].join('.')}" has a reserved name: field names cannot contain "." or be "*", "__proto__", "constructor" or "prototype".`,
    )
  }
  return [...path, key]
}

const isBranchValue = (literal: unknown): literal is BranchValue =>
  literal === null || ['string', 'number', 'boolean'].includes(typeof literal)

interface Walk<T> extends FieldPathVisit {
  claim: (visit: FieldPathVisit) => T | null
  visited: ReadonlySet<z.ZodType>
  unionOption?: boolean
}

function memberBranches<T>(visit: Walk<T>, child: string) {
  return visit.unionOption
    ? [...visit.branches, { path: visit.path, key: child }]
    : visit.branches
}

function discriminatorBranches(
  shape: Record<string, z.ZodType>,
  keys: readonly string[],
  path: string[],
) {
  return keys.flatMap((key) => {
    const values = new Set(
      literalValues(shape[key]).filter((literal) => isBranchValue(literal)),
    )
    if (shape[key]?.safeParse(null).success) values.add(null)
    return values.size > 0 ? [{ path, key, values: [...values] }] : []
  })
}

function* walkDiscriminatedOptions<T>(
  union: z.ZodDiscriminatedUnion,
  keys: readonly string[],
  visit: Walk<T>,
): Generator<T> {
  const discriminators = new Set(keys)
  for (const option of optionsOf(union)) {
    const unwrapped = unwrapZodSchema(option)
    if (unwrapped instanceof z.ZodDiscriminatedUnion) {
      const nested = [...keys, unwrapped.def.discriminator]
      yield* walkDiscriminatedOptions(unwrapped, nested, visit)
      continue
    }
    const shape = (unwrapped as z.ZodObject).shape as Record<string, z.ZodType>
    const branches = [
      ...visit.branches,
      ...discriminatorBranches(shape, keys, visit.path),
    ]
    for (const [child, childSchema] of Object.entries(shape)) {
      const path = childPath(visit.path, child)
      if (discriminators.has(child)) continue
      yield* walkFieldPaths({ ...visit, schema: childSchema, path, branches })
    }
  }
}

function* walkUnion<T>(union: z.ZodUnion, visit: Walk<T>): Generator<T> {
  if (union instanceof z.ZodDiscriminatedUnion) {
    yield* walkDiscriminatedOptions(union, [union.def.discriminator], visit)
    return
  }
  for (const option of optionsOf(union)) {
    const unwrapped = unwrapZodSchema(option)
    yield* walkFieldPaths({
      ...visit,
      schema: option,
      unionOption: 'shape' in unwrapped && !!unwrapped.shape,
    })
  }
}

function* walkObject<T>(
  shape: Record<string, z.ZodType>,
  visit: Walk<T>,
): Generator<T> {
  for (const [child, childSchema] of Object.entries(shape)) {
    yield* walkFieldPaths({
      ...visit,
      schema: childSchema,
      path: childPath(visit.path, child),
      branches: memberBranches(visit, child),
      unionOption: false,
    })
  }
}

const FIXED_PATH_WIDGETS = new Set(['external', 'lookup', 'richtext'])

const needsFixedPath = ({ schema }: FieldPathVisit) =>
  walkZodWrappers(schema, (current) => {
    const meta = cms.get(current) as CMSFieldMetaWithControl | undefined
    if (!meta) return
    const fixed =
      FIXED_PATH_WIDGETS.has(meta.widget ?? '') ||
      REFERENCE_CONTROLS.has(meta.control?.name ?? '')
    return fixed || undefined
  }).result ?? null

function assertPlainRecordValues<T>(record: z.ZodRecord, visit: Walk<T>) {
  const inside = walkFieldPaths({
    path: [...visit.path, '*'],
    schema: record.valueType as z.ZodType,
    branches: visit.branches,
    claim: needsFixedPath,
    visited: visit.visited,
  })
  if (!inside.next().done) {
    throw new Error(
      `Field "${visit.path.join('.')}" is a record: its values cannot hold external, lookup, reference or rich-text fields, which need a fixed path.`,
    )
  }
}

function* walkIntersection<T>(
  intersection: z.ZodIntersection,
  visit: Walk<T>,
): Generator<T> {
  for (const side of intersectionSides(intersection)) {
    yield* walkChildren(unwrapZodSchema(side), visit)
  }
}

function* walkChildren<T>(unwrapped: z.ZodType, visit: Walk<T>): Generator<T> {
  if ('shape' in unwrapped && unwrapped.shape) {
    yield* walkObject(unwrapped.shape as Record<string, z.ZodType>, visit)
  } else if (unwrapped instanceof z.ZodUnion) {
    yield* walkUnion(unwrapped, visit)
  } else if (unwrapped instanceof z.ZodRecord) {
    assertPlainRecordValues(unwrapped, visit)
  } else if (unwrapped instanceof z.ZodIntersection) {
    yield* walkIntersection(unwrapped, visit)
  } else if ('element' in unwrapped && unwrapped.element) {
    yield* walkFieldPaths({
      ...visit,
      schema: unwrapped.element as z.ZodType,
      path: [...visit.path, '*'],
    })
  }
}

function* walkFieldPaths<T>(visit: Walk<T>): Generator<T> {
  const { schema, claim } = visit
  if (visit.visited.has(schema)) return
  const visited = new Set(visit.visited).add(schema)

  const claimed = claim({ path: visit.path, schema, branches: visit.branches })
  if (claimed !== null) {
    yield claimed
    return
  }

  const unwrapped = unwrapZodSchema(schema)
  if (visited.has(unwrapped) && unwrapped !== schema) return
  visited.add(unwrapped)

  yield* walkChildren(unwrapped, { ...visit, visited })
}

/**
 * Every path `claim` recognises, descending no further wherever it does. An
 * array contributes a `*` segment, standing for any index; only recursion
 * stops the walk.
 */
export function collectFieldPaths<T>(
  schema: z.ZodType,
  claim: (visit: FieldPathVisit) => T | null,
  path: string[] = [],
): T[] {
  return [
    ...walkFieldPaths({
      schema,
      claim,
      path,
      branches: [],
      visited: new Set(),
    }),
  ]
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
