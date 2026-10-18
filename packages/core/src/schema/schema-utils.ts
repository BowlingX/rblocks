import * as z from 'zod'

import { isIndexSegment } from '#utils/index-segment.js'
import { isPrototypeKey } from '#utils/set-path'

import type { CMSFieldMeta, CMSFieldMetaWithControl } from './types.js'

import { cms } from './registry.js'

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

export function unwrappedDef(schema: z.ZodType) {
  return unwrapZodSchema(schema)._zod.def as {
    type: string
    format?: string
    values?: readonly unknown[]
  }
}

const fieldMetaCache = new WeakMap<z.ZodType, CMSFieldMeta | undefined>()
const unwrapCache = new WeakMap<z.ZodType, z.ZodType>()

export function unwrapZodSchema(schema: z.ZodType) {
  if (unwrapCache.has(schema)) {
    return unwrapCache.get(schema)!
  }

  const { innermost } = walkZodWrappers(schema, () => {})
  unwrapCache.set(schema, innermost)
  return innermost
}

/** The field or wrapper `getFieldMeta` reads the meta of, e.g. the `z.lazy` of an external field. */
export function fieldMetaCarrier(schema: z.ZodType) {
  return walkZodWrappers(schema, (current) =>
    cms.get(current) ? current : undefined,
  ).result
}

export function getFieldMeta(schema: z.ZodType) {
  if (fieldMetaCache.has(schema)) {
    return fieldMetaCache.get(schema)
  }

  const carrier = fieldMetaCarrier(schema)
  const result = carrier && (cms.get(carrier) as CMSFieldMeta)

  fieldMetaCache.set(schema, result)
  return result
}

export function isRichTextField(schema: z.ZodType) {
  return getFieldMeta(schema)?.widget === 'richtext'
}

export function hasCustomControl(schema: z.ZodType) {
  return (
    (getFieldMeta(schema) as CMSFieldMetaWithControl | undefined)?.control !==
    undefined
  )
}

const optionsByTag = new WeakMap<z.ZodType, Map<unknown, z.ZodType>>()

export const optionsOf = (union: z.ZodUnion) =>
  union.options as readonly z.ZodType[]

function acceptsTag(option: z.ZodType, key: string, tag: unknown): boolean {
  const unwrapped = unwrapZodSchema(option)
  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    return optionsOf(unwrapped).some((nested) => acceptsTag(nested, key, tag))
  }
  const shape = (unwrapped as { shape?: Record<string, z.ZodType> }).shape
  return !!shape?.[key]?.safeParse(tag).success
}

function optionForTag(union: z.ZodDiscriminatedUnion, tag: unknown) {
  let byTag = optionsByTag.get(union)
  if (!byTag) {
    byTag = new Map()
    optionsByTag.set(union, byTag)
  }
  const cached = byTag.get(tag)
  if (cached) return cached
  const key = union.def.discriminator
  const option = optionsOf(union).find((candidate) =>
    acceptsTag(candidate, key, tag),
  )
  if (option) byTag.set(tag, option)
  return option
}

/** The option of a discriminated union that `value` belongs to, by its discriminator; `schema` itself otherwise. */
export function schemaForValue(schema: z.ZodType, value: unknown): z.ZodType {
  const unwrapped = unwrapZodSchema(schema)
  if (!(unwrapped instanceof z.ZodDiscriminatedUnion)) return schema
  if (typeof value !== 'object' || value === null) return schema
  const tag = (value as Record<string, unknown>)[unwrapped.def.discriminator]
  const option = optionForTag(unwrapped, tag)
  return option ? schemaForValue(option, value) : schema
}

const ambiguousUnions = new WeakMap<z.ZodType, boolean>()

function declaresKeyTwice(union: z.ZodUnion) {
  const seen = new Map<string, z.ZodType>()
  for (const option of optionsOf(union)) {
    const unwrapped = unwrapZodSchema(option) as {
      shape?: Record<string, z.ZodType>
    }
    for (const [key, child] of Object.entries(unwrapped.shape ?? {})) {
      const known = seen.get(key)
      if (known && known !== child) return true
      seen.set(key, child)
    }
  }
  return false
}

function plainOptionFor(unwrapped: z.ZodType, value: unknown) {
  if (unwrapped instanceof z.ZodDiscriminatedUnion) return
  if (!(unwrapped instanceof z.ZodUnion) || value === undefined) return
  let ambiguous = ambiguousUnions.get(unwrapped)
  if (ambiguous === undefined) {
    ambiguous = declaresKeyTwice(unwrapped)
    ambiguousUnions.set(unwrapped, ambiguous)
  }
  if (!ambiguous) return
  return optionsOf(unwrapped).find((option) => option.safeParse(value).success)
}

function optionForValue(schema: z.ZodType, value: unknown): z.ZodType {
  const option = plainOptionFor(unwrapZodSchema(schema), value)
  return option ? optionForValue(option, value) : schemaForValue(schema, value)
}

function shapeChild(object: { shape?: unknown }, part: string) {
  const shape = object.shape as Record<string, z.ZodType>
  return Object.hasOwn(shape, part) ? shape[part]! : null
}

function recordChild(record: z.ZodRecord, part: string) {
  return isPrototypeKey(part) ? null : (record.valueType as z.ZodType)
}

function childSchemaFor(unwrapped: z.ZodType, part: string): z.ZodType | null {
  if ('shape' in unwrapped && unwrapped.shape) {
    return shapeChild(unwrapped, part)
  }
  if (unwrapped instanceof z.ZodUnion) {
    for (const option of optionsOf(unwrapped)) {
      const child = childSchemaFor(unwrapZodSchema(option), part)
      if (child) return child
    }
    return null
  }
  if (unwrapped instanceof z.ZodRecord) return recordChild(unwrapped, part)
  return isIndexSegment(part)
    ? (getArrayElementSchema(unwrapped) ?? null)
    : null
}

/** The schema at `path`; with `value`, a union on the way resolves to the option the value belongs to. */
export function getSchemaAtPath(
  schema: z.ZodType,
  path: string | string[],
  value?: unknown,
) {
  const parts = Array.isArray(path) ? path : path.split('.')
  let current: z.ZodType | null = schema
  let node = value
  for (const part of parts) {
    current = childSchemaFor(
      unwrapZodSchema(optionForValue(current, node)),
      part,
    )
    if (!current) return null
    node =
      typeof node === 'object' && node !== null
        ? Reflect.get(node, part)
        : undefined
  }
  return current
}

export function isOptionalOrNullable(schema: z.ZodType) {
  // oxlint-disable-next-line unicorn/no-useless-undefined
  return schema.safeParse(undefined).success || schema.safeParse(null).success
}

export function resolveStructuralDefault(fieldSchema: z.ZodType) {
  const unwrapped = unwrapZodSchema(fieldSchema)

  if (unwrapped instanceof z.ZodArray) {
    return []
  }

  if (unwrapped instanceof z.ZodRecord) {
    return {}
  }

  if (
    unwrapped instanceof z.ZodDiscriminatedUnion ||
    unwrapped instanceof z.ZodUnion
  ) {
    const [first] = unwrapped.options as z.ZodType[]
    if (first) return resolveStructuralDefault(first)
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

export function getFieldMetaAtPath(schema: z.ZodType, path: string | string[]) {
  const fieldSchema = getSchemaAtPath(schema, path)
  return fieldSchema ? getFieldMeta(fieldSchema) : undefined
}

export function getFieldSchemaAtPath(schema: z.ZodType, path: string[]) {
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
export function getNumericConstraints(schema: z.ZodType | null | undefined) {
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

/** A string schema without a format, however wrapped. */
export function isPlainStringSchema(schema: z.ZodType) {
  const def = unwrapZodSchema(schema)._zod.def as {
    type: string
    format?: string
  }
  return def.type === 'string' && def.format === undefined
}

/** The values a literal or enum schema matches; empty for anything else. */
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
