import { z } from 'zod'

import { SeedDefaultSlotsSchema } from '#edit/seed-default-slots.js'

export const RenderSourceSchema = z.enum(['draft', 'published'])

export type RenderSource = z.infer<typeof RenderSourceSchema>

const DocumentSnapshotSchema = z.object({
  kind: z.literal('document'),
  documentId: z.string(),
  variantId: z.string().nullable().describe('Null reads the published mirror.'),
  at: z.string().nullable(),
  publishedSymbols: z.boolean().optional(),
  nodeId: z.string().optional(),
})

export type DocumentSnapshotArgs = z.infer<typeof DocumentSnapshotSchema>

const ComponentSnapshotSchema = z.object({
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

export const RenderTargetSchema = z.object({
  kind: z.enum(['document', 'node', 'component']),
  name: z.string(),
  source: RenderSourceSchema.optional(),
  editorUrl: z
    .string()
    .optional()
    .describe('Editor preview deep link; absent for component previews.'),
  snapshot: SnapshotArgsSchema.describe(
    'Passed verbatim to read_render_snapshot by the preview app.',
  ),
})

export type RenderTarget = z.infer<typeof RenderTargetSchema>
