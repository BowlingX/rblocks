import { LOOKUP_MODES } from '@rblocks/core/schema'
import { LINK_KINDS } from '@rblocks/core/tiptap/schema'
import * as z from 'zod'

import type { LookupFieldConstraint } from '#registry/field-constraints.js'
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

const BranchesSchema = z
  .array(
    z.object({
      path: z.array(z.string()),
      key: z.string(),
      values: z
        .array(z.union([z.string(), z.number(), z.boolean(), z.null()]))
        .readonly()
        .optional(),
    }),
  )
  .readonly()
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
  tables: z
    .object({
      colors: z
        .array(z.object({ label: z.string(), value: z.string() }))
        .readonly(),
    })
    .optional(),
  imageEdit: z.literal(false).optional(),
  overridable: OverridableSchema,
  headingLevels: z.array(z.number()).readonly().optional(),
  linkKinds: z.array(z.enum(LINK_KINDS)).readonly().optional(),
  branches: BranchesSchema,
  example: z.unknown(),
}) satisfies z.ZodType<RichTextConstraint>

export const ReferenceFieldSchema = z.object({
  path: z.string(),
  kind: z.enum(['asset', 'link', 'item']),
  multiple: z.boolean(),
  documentTypes: z
    .array(z.string())
    .readonly()
    .optional()
    .describe('A link field that takes only pages of these document types.'),
  collection: z
    .string()
    .optional()
    .describe('The collection an item field takes ids from.'),
  branches: BranchesSchema,
  overridable: OverridableSchema,
}) satisfies z.ZodType<ReferenceFieldConstraint>

export const LookupFieldSchema = z.object({
  path: z.string(),
  lookup: z.string(),
  mode: z.enum(LOOKUP_MODES),
  multiple: z.boolean(),
  branches: BranchesSchema,
}) satisfies z.ZodType<LookupFieldConstraint>
