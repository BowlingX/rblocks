import type * as z from 'zod'

import type { DocumentSchemaInput } from '#schema/document.js'

import { resolveStructuralDefaults } from '#schema/schema-utils.js'

import { pickSchema } from '../pick-schema.js'

/** Stored meta fields over the type's `defaultMeta`, with structural defaults filled in as rendering does, parsed with its schema narrowed to `fields`. */
export function documentData(
  docType: Pick<DocumentSchemaInput, 'meta' | 'defaultMeta'>,
  raw: unknown,
  fields?: readonly string[],
) {
  const stored: Record<string, unknown> = {
    ...docType.defaultMeta?.(),
    ...(raw as Record<string, unknown> | null),
  }
  resolveStructuralDefaults(
    docType.meta.shape as Record<string, z.ZodType>,
    stored,
  )
  return pickSchema(docType.meta, fields).safeParse(stored)
}
