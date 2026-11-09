import * as z from 'zod'

import { isIndexSegment } from '#utils/index-segment.js'
import { isPrototypeKey } from '#utils/set-path'

import { getFieldMeta } from './field-meta.js'
import { intersectionSides } from './json-schema.js'
import { getArrayElementSchema, unwrapZodSchema } from './unwrap.js'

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

function firstChildSchema(schemas: readonly z.ZodType[], part: string) {
  for (const schema of schemas) {
    const child = childSchemaFor(unwrapZodSchema(schema), part)
    if (child) return child
  }
  return null
}

function childSchemaFor(unwrapped: z.ZodType, part: string): z.ZodType | null {
  if ('shape' in unwrapped && unwrapped.shape) {
    return shapeChild(unwrapped, part)
  }
  if (unwrapped instanceof z.ZodUnion) {
    return firstChildSchema(optionsOf(unwrapped), part)
  }
  if (unwrapped instanceof z.ZodIntersection) {
    return firstChildSchema(intersectionSides(unwrapped), part)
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

export function getFieldMetaAtPath(schema: z.ZodType, path: string | string[]) {
  const fieldSchema = getSchemaAtPath(schema, path)
  return fieldSchema ? getFieldMeta(fieldSchema) : undefined
}

export function getFieldSchemaAtPath(schema: z.ZodType, path: string[]) {
  return getSchemaAtPath(schema, path) ?? undefined
}
