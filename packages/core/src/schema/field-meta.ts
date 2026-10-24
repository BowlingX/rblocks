import type * as z from 'zod'

import type { CMSFieldMeta, CMSFieldMetaWithControl } from './types.js'

import { cms } from './registry.js'
import { walkZodWrappers } from './unwrap.js'

const fieldMetaCache = new WeakMap<z.ZodType, CMSFieldMeta | undefined>()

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
