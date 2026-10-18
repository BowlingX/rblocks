import * as z from 'zod'

import type { Indexed, IndexFlag, WithIndex } from '#schema/indexed.js'
import type { BaseFieldMeta, IndexableFieldMeta } from '#schema/types.js'

import { SLUG_PATH_PATTERN } from '#cms/tree-core/slug-pattern.js'
import { createCustomField } from '#schema'
import { uuidSchema } from '#utils/uuid'

import type { BuiltinControls } from '../controls/index.js'

import {
  LINK_CONTROL_NAME,
  LINK_LIST_CONTROL_NAME,
  LINK_REFERENCE_SCHEMA_ID,
} from './control-names.js'

export type LinkFieldOptions = Omit<BaseFieldMeta, 'yjs'> &
  Pick<IndexableFieldMeta, 'index'> & {
    /** Only documents of these types can be picked. */
    documentType?: string | readonly string[]
  }

const linkCustomField = createCustomField<BuiltinControls>()

export const linkValueSchema = z
  .object({
    $link: z.literal(true),
    id: uuidSchema,
    slugPath: z.string().regex(SLUG_PATH_PATTERN),
  })
  .meta({ id: LINK_REFERENCE_SCHEMA_ID })

type LinkValueSchema = typeof linkValueSchema

/**
 * A document reference picked from the document tree. Stores
 * `{ $link: true, id, slugPath }` (or an array of those with `multiple`);
 * `slugPath` is a snapshot from selection time that the application maps to a
 * URL — routing conventions live in the integration layer, not in the field.
 */
export function link<const TIndex extends IndexFlag = undefined>(
  options?: WithIndex<LinkFieldOptions, TIndex> & { multiple?: false },
): Indexed<z.ZodDefault<z.ZodNullable<LinkValueSchema>>, TIndex, string>
export function link<const TIndex extends IndexFlag = undefined>(
  options: WithIndex<LinkFieldOptions, TIndex> & { multiple: true },
): Indexed<z.ZodDefault<z.ZodArray<LinkValueSchema>>, TIndex, string>
export function link(
  options: LinkFieldOptions & { multiple?: boolean } = {},
): z.ZodType {
  const { multiple, documentType, ...meta } = options
  const control = documentType
    ? { options: { documentTypes: [documentType].flat() } }
    : {}

  if (multiple) {
    return linkCustomField(linkValueSchema.array().default([]), {
      ...meta,
      control: { name: LINK_LIST_CONTROL_NAME, ...control },
    })
  }

  return linkCustomField(linkValueSchema.nullable().default(null), {
    ...meta,
    control: { name: LINK_CONTROL_NAME, ...control },
  })
}
