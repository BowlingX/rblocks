import type * as z from 'zod'

import type { DocumentSchemaInput } from '#schema/document.js'

import { resolveStructuralDefaults } from '#schema/schema-utils.js'

import { pickSchema } from '../pick-schema.js'

type MetaSource = Pick<DocumentSchemaInput, 'meta' | 'defaultMeta'>

/** Stored meta fields over the type's `defaultMeta`, with structural defaults filled in as rendering does. */
export function storedMeta(docType: MetaSource, raw: unknown) {
  const stored: Record<string, unknown> = {
    ...docType.defaultMeta?.(),
    ...(raw as Record<string, unknown> | null),
  }
  resolveStructuralDefaults(
    docType.meta.shape as Record<string, z.ZodType>,
    stored,
  )
  return stored
}

/** `storedMeta` parsed with the type's schema narrowed to `fields`. */
export function documentData(
  docType: MetaSource,
  raw: unknown,
  fields?: readonly string[],
) {
  return pickSchema(docType.meta, fields).safeParse(storedMeta(docType, raw))
}
