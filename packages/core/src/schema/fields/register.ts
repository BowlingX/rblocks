import type { z } from 'zod'

import type { JsonSchemaAnnotations, TextFieldMeta } from '../types.js'

import { registerCmsMeta } from '../registry.js'

export function registerField<
  T extends z.ZodType,
  M extends JsonSchemaAnnotations,
>(schema: T, meta: M): T {
  return registerCmsMeta(schema, meta)
}

export function withMeta<T extends z.ZodType, M extends JsonSchemaAnnotations>(
  schema: T,
  meta: M | undefined,
): T {
  return meta ? registerField(schema, meta) : schema
}

export function formatField<T extends z.ZodType<string>>(create: () => T) {
  return (meta?: TextFieldMeta) => withMeta(create(), meta)
}
