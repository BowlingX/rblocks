import { VIEWPORT_PRESET_IDS } from '@rblocks/core/viewport'
import * as z from 'zod'

import { SeedDefaultSlotsSchema } from '#edit/seed-default-slots.js'
import { MAX_IMAGE_BASE64 } from '#tools/render/image-limit.js'
import { StaticDocumentSchema } from '#tools/static-content.js'
import { TreeKindSchema } from '#tools/tree-kind.js'

export const RenderSourceSchema = z.enum(['draft', 'published'])

export type RenderSource = z.infer<typeof RenderSourceSchema>

const DocumentSnapshotSchema = z.strictObject({
  kind: z.literal('document'),
  documentId: z.string(),
  context: z.strictObject({
    at: z.string().nullish(),
    variants: z.array(z.string().nullish()).nullish(),
  }),
  published: z.boolean().describe('False reads drafts.'),
  publishedSymbols: z.boolean().optional(),
  nodeId: z.string().optional(),
})

export type DocumentSnapshotArgs = z.infer<typeof DocumentSnapshotSchema>

const ComponentSnapshotSchema = z.strictObject({
  kind: z.literal('component'),
  type: z.string(),
  props: z.record(z.string(), z.unknown()),
  seedDefaultSlots: SeedDefaultSlotsSchema.optional(),
})

export type ComponentSnapshotArgs = z.infer<typeof ComponentSnapshotSchema>

export const SnapshotArgsSchema = z.discriminatedUnion('kind', [
  DocumentSnapshotSchema,
  ComponentSnapshotSchema,
])

export type SnapshotArgs = z.infer<typeof SnapshotArgsSchema>

export const RenderOriginSchema = z.strictObject({
  rowId: z.string(),
  tree: TreeKindSchema,
  variant: z.string().optional(),
  source: RenderSourceSchema,
  at: z.string().nullable(),
  nodeId: z.string().optional(),
})

export type RenderOrigin = z.infer<typeof RenderOriginSchema>

export const ViewportSchema = z.enum(VIEWPORT_PRESET_IDS)

const CaptureSchema = z
  .object({ id: z.string(), viewport: ViewportSchema })
  .describe('Set by screenshot_preview: the app captures this render once.')

export type Capture = z.infer<typeof CaptureSchema>

export const DocumentTargetSchema = z.object({
  kind: z.literal(['document', 'node']),
  name: z.string(),
  editorUrl: z.string().describe('Editor preview deep link.'),
  snapshot: DocumentSnapshotSchema.describe(
    'Passed verbatim to read_render_snapshot by the preview app.',
  ),
  origin: RenderOriginSchema.describe(
    'What was asked for; re-resolved through resolve_render_target when the preview app refreshes.',
  ),
  capture: CaptureSchema.optional(),
})

export type RenderDocumentTarget = z.infer<typeof DocumentTargetSchema>

export const ComponentTargetSchema = z.object({
  kind: z.literal('component'),
  name: z.string(),
  snapshot: ComponentSnapshotSchema.describe(
    'Passed verbatim to read_render_snapshot by the preview app.',
  ),
  capture: CaptureSchema.optional(),
})

export type RenderComponentTarget = z.infer<typeof ComponentTargetSchema>

/** A document target re-resolves from its row; a component target is self-contained. */
export const RenderTargetSchema = z.discriminatedUnion('kind', [
  DocumentTargetSchema,
  ComponentTargetSchema,
])

export type RenderTarget = z.infer<typeof RenderTargetSchema>

export const SnapshotSchema = z.object({
  document: StaticDocumentSchema,
  deleted: z
    .boolean()
    .describe(
      'The document is no longer in any tree; the preview shows retained content.',
    ),
})

export type SnapshotResult = z.infer<typeof SnapshotSchema>

const ListPageSchema = z.union([
  z.object({ items: z.array(z.unknown()), nextCursor: z.string().nullable() }),
  z.object({ error: z.string() }),
])

export type ListPage = z.infer<typeof ListPageSchema>

export const ListPagesSchema = z.object({
  collections: z.array(ListPageSchema).describe('One per collection query.'),
  documents: z.array(ListPageSchema).describe('One per document query.'),
})

export const DeliveredAssetsSchema = z.object({
  assets: z.array(
    z.looseObject({ id: z.string(), transform: z.string().nullable() }),
  ),
})

export const RefreshRenderSchema = z.object({
  render: SnapshotSchema.extend({ target: DocumentTargetSchema })
    .nullable()
    .describe('Null once the row is gone; the app keeps the target it holds.'),
})

export const CapturedImageSchema = z.strictObject({
  data: z.base64().max(MAX_IMAGE_BASE64),
  mimeType: z.literal('image/png'),
  width: z.int().positive(),
  height: z.int().positive(),
  cropped: z.boolean().describe('The page is taller than the captured height.'),
})

export type CapturedImage = z.infer<typeof CapturedImageSchema>

export type CaptureResult = { image: CapturedImage } | { error: string }
