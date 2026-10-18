import * as z from 'zod'

import { isPrototypeKey } from '#utils/set-path'

import type { CMSFieldMeta } from './types.js'

import { cms } from './registry.js'
import {
  literalValues,
  unwrapZodSchema,
  walkZodWrappers,
} from './schema-utils.js'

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

interface DiscriminatedDef {
  options: z.ZodType[]
  discriminator: string
}

const discriminatedDef = (union: z.ZodType) =>
  (union as unknown as { _zod: { def: DiscriminatedDef } })._zod.def

function* walkDiscriminatedOptions<T>(
  options: readonly z.ZodType[],
  keys: readonly string[],
  visit: Walk<T>,
): Generator<T> {
  for (const option of options) {
    const unwrapped = unwrapZodSchema(option)
    if (unwrapped instanceof z.ZodDiscriminatedUnion) {
      const def = discriminatedDef(unwrapped)
      yield* walkDiscriminatedOptions(
        def.options,
        [...keys, def.discriminator],
        visit,
      )
      continue
    }
    const shape = (unwrapped as z.ZodObject).shape as Record<string, z.ZodType>
    const branches: WalkBranch[] = [...visit.branches]
    for (const key of keys) {
      const values = literalValues(shape[key]).filter((literal) =>
        isBranchValue(literal),
      )
      if (values.length > 0) branches.push({ path: visit.path, key, values })
    }
    const discriminators = new Set(keys)
    for (const [child, childSchema] of Object.entries(shape)) {
      if (discriminators.has(child)) continue
      yield* walkFieldPaths({
        ...visit,
        schema: childSchema,
        path: childPath(visit.path, child),
        branches,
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
    const isObject = 'shape' in unwrappedOption && !!unwrappedOption.shape
    yield* walkFieldPaths({
      ...visit,
      schema: option,
      branches: isObject
        ? [...visit.branches, { unionPath: visit.path }]
        : visit.branches,
    })
  }
}

type WalkBranch = FieldPathBranch | { unionPath: string[] }

function resolvedBranches(branches: readonly WalkBranch[], path: string[]) {
  return branches.flatMap((branch): FieldPathBranch[] => {
    if (!('unionPath' in branch)) return [branch]
    const key = path[branch.unionPath.length]
    return key === undefined ? [] : [{ path: branch.unionPath, key }]
  })
}

interface Walk<T> extends Omit<FieldPathVisit, 'branches'> {
  branches: readonly WalkBranch[]
  claim: (visit: FieldPathVisit) => T | null
  visited: ReadonlySet<z.ZodType>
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
    })
  }
}

function assertPlainRecordValues<T>(record: z.ZodRecord, visit: Walk<T>) {
  const inside = walkFieldPaths({
    ...visit,
    schema: record.valueType as z.ZodType,
    path: [...visit.path, '*'],
  })
  if (!inside.next().done) {
    throw new Error(
      `Field "${visit.path.join('.')}" is a record: its values cannot hold external, lookup, reference or rich-text fields, which need a fixed path.`,
    )
  }
}

function* walkChildren<T>(unwrapped: z.ZodType, visit: Walk<T>): Generator<T> {
  if ('shape' in unwrapped && unwrapped.shape) {
    yield* walkObject(unwrapped.shape as Record<string, z.ZodType>, visit)
  } else if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    const def = discriminatedDef(unwrapped)
    childPath(visit.path, def.discriminator)
    yield* walkDiscriminatedOptions(def.options, [def.discriminator], visit)
  } else if (unwrapped instanceof z.ZodUnion) {
    yield* walkUnion(unwrapped, visit)
  } else if (unwrapped instanceof z.ZodRecord) {
    assertPlainRecordValues(unwrapped, visit)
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

  const claimed = claim({
    path: visit.path,
    schema,
    branches: resolvedBranches(visit.branches, visit.path),
  })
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
