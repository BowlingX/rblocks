import { z } from 'zod'

import type { BaseFieldMeta, CMSFieldMeta } from './types.js'

export const cms = z.registry<CMSFieldMeta>()

/**
 * Registers `meta` with the CMS registry and promotes `label`/`description`
 * to JSON Schema `title`/`description` so RJSF picks them up at render time.
 */
export function registerCmsMeta<T extends z.ZodType, M extends BaseFieldMeta>(
  schema: T,
  meta: M,
): T {
  const { label, description, ...registryMeta } = meta
  ;(schema as z.ZodType).register(cms, registryMeta as CMSFieldMeta)

  if (!label && !description) return schema
  const jsonMeta: Record<string, string> = {}
  if (label) jsonMeta['title'] = label
  if (description) jsonMeta['description'] = description
  return schema.meta(jsonMeta) as T
}
