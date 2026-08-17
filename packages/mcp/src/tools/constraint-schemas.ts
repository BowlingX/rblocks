import { LINK_KINDS } from '@rblocks/core/tiptap/schema'
import { z } from 'zod'

import type { ReferenceFieldConstraint } from '../registry/reference-fields.js'

/**
 * Align- and list-items group as a nested array, which JSON Schema cannot
 * constrain further; the toolbar vocabulary itself exists in core as a type
 * only, so the entries stay strings rather than an enum.
 */
const ToolbarEntrySchema = z.union([z.string(), z.array(z.string()).readonly()])

export const RichTextConstraintSchema = z.object({
  path: z.string(),
  features: z
    .union([z.literal('auto'), z.array(ToolbarEntrySchema).readonly()])
    .optional(),
  singleBlock: z
    .object({ tag: z.enum(['paragraph', 'heading', 'inline']) })
    .optional(),
  assetKinds: z
    .union([z.literal('any'), z.array(z.string()).readonly()])
    .optional(),
  imageEdit: z.literal(false).optional(),
  headingLevels: z.array(z.number()).readonly().optional(),
  linkKinds: z.array(z.enum(LINK_KINDS)).readonly().optional(),
  example: z.unknown(),
})

export const ReferenceFieldSchema = z.object({
  path: z.string(),
  kind: z.enum(['asset', 'link']),
  multiple: z.boolean(),
  scope: z
    .union([
      z.object({
        discriminatorPath: z.array(z.string()),
        discriminatorValue: z.string(),
      }),
      z.object({ unionPath: z.array(z.string()) }),
    ])
    .optional(),
}) satisfies z.ZodType<ReferenceFieldConstraint>
