import { isPlainObject } from 'es-toolkit'
import * as z from 'zod'

import type { AssetOverridesMeta } from '#schema'

import type { AssetMetadataOverride, AssetMetadataSchema } from './types.js'

const RESERVED_KEYS = ['altText', 'tags', 'caption', 'watermark'] as const

type ReservedKey = (typeof RESERVED_KEYS)[number]

type HasDefault<T> = T extends
  | z.ZodDefault<z.ZodType>
  | z.ZodPrefault<z.ZodType>
  ? true
  : T extends z.ZodOptional<infer Inner> | z.ZodNullable<infer Inner>
    ? HasDefault<Inner>
    : false

/** The stored per-placement overrides, before a field narrows them to its `overridable` keys. */
export const assetMetadataOverrideSchema = z.record(
  z.string(),
  z.union([z.string(), z.number()]),
)

/** A value `assetMetadataOverrideSchema` stores: a string or a finite number. */
export function isOverrideValue(
  value: unknown,
): value is AssetMetadataOverride[string] {
  return (
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
}

type Unwrapped<T> = T extends
  | z.ZodOptional<infer Inner>
  | z.ZodNullable<infer Inner>
  ? Unwrapped<Inner>
  : T

type ShapeOf<T> =
  T extends z.ZodObject<infer Shape>
    ? Shape
    : T extends z.ZodDiscriminatedUnion<infer Options>
      ? Options[number] extends infer Option
        ? Option extends z.ZodObject<infer Shape>
          ? Shape
          : never
        : never
      : never

type NestedDepth = [never, 0, 1]

type FieldPaths<T, K extends string, Depth extends number> =
  HasDefault<T> extends true
    ? never
    : Unwrapped<T> extends z.ZodLiteral
      ? never
      : z.output<T> extends string | number | null | undefined
        ? K
        : Depth extends 0
          ? never
          : `${K}.${ShapePaths<ShapeOf<Unwrapped<T>>, NestedDepth[Depth]>}`

type ShapePaths<Shape, Depth extends number> = Shape extends unknown
  ? {
      [K in keyof Shape & string]: FieldPaths<Shape[K], K, Depth>
    }[keyof Shape & string]
  : never

/** Dot paths into the asset metadata schema a placement may override: string, number and enum leaves without a default, up to three levels deep and through every option of a discriminated union. */
export type OverridableKey<Shape extends z.ZodRawShape> = Exclude<
  ShapePaths<Shape, 2>,
  ReservedKey
>

const SCALAR_TYPES = new Set(['string', 'number', 'enum'])

const MAX_PATH_DEPTH = 3

function unwrapOptional(schema: z.ZodType): z.ZodType {
  return schema instanceof z.ZodOptional || schema instanceof z.ZodNullable
    ? unwrapOptional(schema.unwrap() as z.ZodType)
    : schema
}

function childFields(schema: z.ZodType, segment: string): z.ZodType[] {
  const inner = unwrapOptional(schema)
  if (inner instanceof z.ZodDiscriminatedUnion) {
    return (inner.options as z.ZodType[]).flatMap((option) =>
      childFields(option, segment),
    )
  }
  if (!(inner instanceof z.ZodObject) || !Object.hasOwn(inner.shape, segment)) {
    return []
  }
  return [inner.shape[segment] as z.ZodType]
}

function overridableField(schema: AssetMetadataSchema, path: string) {
  if ((RESERVED_KEYS as readonly string[]).includes(path)) {
    throw new Error(`Asset metadata key "${path}" is reserved.`)
  }
  const segments = path.split('.')
  const matches =
    segments.length > MAX_PATH_DEPTH
      ? []
      : segments.reduce<z.ZodType[]>(
          (parents, segment) =>
            parents.flatMap((parent) => childFields(parent, segment)),
          [schema],
        )
  const [fieldSchema, ...others] = new Set(matches)
  if (!fieldSchema) {
    throw new Error(`Asset metadata schema has no key "${path}" to override.`)
  }
  if (others.length > 0) {
    throw new Error(
      `Asset metadata key "${path}" has a different schema in each union branch; only a key every branch shares can be overridden.`,
    )
  }
  if (!SCALAR_TYPES.has(unwrapOptional(fieldSchema).def.type)) {
    throw new Error(
      `Asset metadata key "${path}" is not overridable: only string, number and enum fields without a default are.`,
    )
  }
  return fieldSchema
}

/** Builds the flat override schema of the dot paths in `keys` from the schema's shape, which also works on a refined object. */
export function pickOverridable(
  schema: AssetMetadataSchema,
  keys: readonly string[],
) {
  const picked = Object.fromEntries(
    keys.map((key) => [key, overridableField(schema, key)]),
  )
  return {
    keys,
    schema: z.strictObject(picked).partial(),
  } satisfies AssetOverridesMeta
}

function withValueAt(
  record: Record<string, unknown>,
  [head = '', ...rest]: string[],
  value: unknown,
): Record<string, unknown> {
  if (rest.length === 0) return { ...record, [head]: value }
  const child = Object.hasOwn(record, head) ? record[head] : undefined
  return {
    ...record,
    [head]: withValueAt(isPlainObject(child) ? child : {}, rest, value),
  }
}

/** The asset's nested metadata with the placement's flat, dot path keyed override merged into a copy, limited to keys still overridable. */
export function effectiveMetadata<T extends Record<string, unknown>>(
  asset: T | null,
  override: AssetMetadataOverride | null | undefined,
  keys: readonly string[],
) {
  if (!asset || !override) return asset
  const applied = keys.filter((key) => Object.hasOwn(override, key))
  if (applied.length === 0) return asset
  return applied.reduce<Record<string, unknown>>(
    (merged, key) => withValueAt(merged, key.split('.'), override[key]),
    asset,
  ) as T
}
