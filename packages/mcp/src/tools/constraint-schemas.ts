import { LINK_KINDS } from '@rblocks/core/tiptap/schema'
import * as z from 'zod'

import type { ReferenceFieldConstraint } from '#registry/reference-fields.js'
import type { RichTextConstraint } from '#registry/richtext-constraints.js'

/**
 * The toolbar vocabulary exists in core as a type only, so the wire carries strings; the type is
 * asserted because these values are projected from core meta, never parsed from a caller.
 */
const ToolbarEntrySchema = z.union([z.string(), z.array(z.string()).readonly()])
const FeaturesSchema = z
  .union([z.literal('auto'), z.array(ToolbarEntrySchema).readonly()])
  .optional() as z.ZodType<RichTextConstraint['features']>

const OverridableSchema = z
  .object({ keys: z.array(z.string()).readonly(), schema: z.unknown() })
  .optional()

export const RichTextConstraintSchema = z.object({
  path: z.string(),
  features: FeaturesSchema,
  singleBlock: z
    .object({ tag: z.enum(['paragraph', 'heading', 'inline']) })
    .optional(),
  assetKinds: z
    .union([z.literal('any'), z.array(z.string()).readonly()])
    .optional(),
  imageEdit: z.literal(false).optional(),
  overridable: OverridableSchema,
  headingLevels: z.array(z.number()).readonly().optional(),
  linkKinds: z.array(z.enum(LINK_KINDS)).readonly().optional(),
  example: z.unknown(),
}) satisfies z.ZodType<RichTextConstraint>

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
  overridable: OverridableSchema,
}) satisfies z.ZodType<ReferenceFieldConstraint>
