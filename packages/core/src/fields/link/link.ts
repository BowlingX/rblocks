import { z } from 'zod'

import type { BaseFieldMeta } from '#schema/types.js'

import { createCustomField } from '#schema'

import type { BuiltinControls } from '../controls/index.js'

import { LINK_CONTROL_NAME, LINK_LIST_CONTROL_NAME } from './control-names.js'

export type LinkFieldOptions = Omit<BaseFieldMeta, 'yjs'>

const linkCustomField = createCustomField<BuiltinControls>()

const createLinkValueSchema = () =>
  z.object({
    $link: z.literal(true),
    id: z.uuid(),
    slugPath: z.string(),
  })

type LinkValueSchema = ReturnType<typeof createLinkValueSchema>

/**
 * A document reference picked from the document tree. Stores
 * `{ $link: true, id, slugPath }` (or an array of those with `multiple`);
 * `slugPath` is a snapshot from selection time — build URLs via `linkHref`.
 */
export function link(
  options?: LinkFieldOptions & { multiple?: false },
): z.ZodDefault<z.ZodNullable<LinkValueSchema>>
export function link(
  options: LinkFieldOptions & { multiple: true },
): z.ZodDefault<z.ZodArray<LinkValueSchema>>
export function link(
  options: LinkFieldOptions & { multiple?: boolean } = {},
): z.ZodType {
  const { multiple, ...meta } = options

  if (multiple) {
    return linkCustomField(createLinkValueSchema().array().default([]), {
      ...meta,
      control: { name: LINK_LIST_CONTROL_NAME },
    })
  }

  return linkCustomField(createLinkValueSchema().nullable().default(null), {
    ...meta,
    control: { name: LINK_CONTROL_NAME },
  })
}
