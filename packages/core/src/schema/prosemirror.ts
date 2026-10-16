import type { ReactNode } from 'react'

import * as z from 'zod'

/** Minimal ProseMirror mark structure */
export interface ProseMirrorMark {
  type: string
  attrs?: Record<string, unknown>
}

/** Minimal ProseMirror node structure - allows additional properties */
export interface ProseMirrorNode {
  type: string
  content?: ProseMirrorNode[]
  text?: string
  attrs?: Record<string, unknown>
  marks?: ProseMirrorMark[]
}

/** ProseMirror document JSON (what richtext fields store/default to) */
export type ProseMirrorJSON = ProseMirrorNode

/** Zod schema for ProseMirror marks */
export const proseMirrorMarkSchema = z.object({
  type: z.string(),
  attrs: z.record(z.string(), z.unknown()).optional(),
})

/** `$defs` key the node schema is emitted under by every JSON Schema consumer. */
export const PROSEMIRROR_NODE_SCHEMA_ID = 'ProseMirrorNode'

/** Zod schema for ProseMirror nodes (recursive) */
export const proseMirrorNodeSchema: z.ZodType<
  ProseMirrorNode,
  ProseMirrorNode
> = z
  .lazy(() =>
    z.object({
      type: z.string(),
      content: z.array(proseMirrorNodeSchema).optional(),
      text: z.string().optional(),
      attrs: z.record(z.string(), z.unknown()).optional(),
      marks: z.array(proseMirrorMarkSchema).optional(),
    }),
  )
  .meta({ id: PROSEMIRROR_NODE_SCHEMA_ID })

/** `$defs` key of the document root a rich-text field stores. */
export const PROSEMIRROR_DOC_SCHEMA_ID = 'ProseMirrorDoc'

/** Zod schema for what a rich-text field stores: a `doc` root over ProseMirror nodes. */
export const proseMirrorDocSchema: z.ZodType<ProseMirrorJSON, ProseMirrorJSON> =
  z
    .object({
      type: z.literal('doc'),
      content: z.array(proseMirrorNodeSchema).optional(),
      attrs: z.record(z.string(), z.unknown()).optional(),
    })
    .meta({ id: PROSEMIRROR_DOC_SCHEMA_ID })

declare const RichTextBrand: unique symbol
/** RichText field renders as ReactNode but stores as ProseMirrorJSON */
export type RichTextField = ReactNode & { readonly [RichTextBrand]: true }

declare const ImageBrand: unique symbol
export type ImageField = { src: string; alt?: string } & {
  readonly [ImageBrand]: true
}
