import type * as z from 'zod'

import type { Indexed, IndexFlag, WithIndex } from '../indexed.js'
import type { JsonSchemaAnnotations, TextFieldMeta } from '../types.js'

import { registerCmsMeta } from '../registry.js'

export function registerField<
  T extends z.ZodType,
  M extends JsonSchemaAnnotations,
>(schema: T, meta: M) {
  return registerCmsMeta(schema, meta)
}

export function withMeta<T extends z.ZodType, M extends JsonSchemaAnnotations>(
  schema: T,
  meta: M | undefined,
) {
  return meta ? registerField(schema, meta) : schema
}

/** `withMeta`, typed as indexed when `meta` sets `index`; `V` is the value type filters take. */
export function indexedField<
  T extends z.ZodType,
  TIndex extends IndexFlag,
  V = NonNullable<z.output<T>>,
>(schema: T, meta: (JsonSchemaAnnotations & { index?: TIndex }) | undefined) {
  return withMeta(schema, meta) as Indexed<T, TIndex, V>
}

export function formatField<T extends z.ZodType<string>, P = never>(
  create: (params?: P) => T,
) {
  return <const TIndex extends IndexFlag = undefined>(
    meta?: WithIndex<TextFieldMeta, TIndex>,
    params?: P,
  ) => indexedField(create(params), meta)
}
