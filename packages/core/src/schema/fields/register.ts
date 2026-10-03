import type * as z from 'zod'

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

export function formatField<T extends z.ZodType<string>, P = never>(
  create: (params?: P) => T,
) {
  return (meta?: TextFieldMeta, params?: P) => withMeta(create(params), meta)
}
