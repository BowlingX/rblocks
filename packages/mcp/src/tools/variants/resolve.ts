import type { ResultOf } from '@graphql-typed-document-node/core'

import * as z from 'zod'

import type { DocumentStatus } from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'

import { VariantRowFragment } from '#graphql/operations.js'
import {
  type DocumentRow,
  type ResolvedTreeRow,
  resolveDocumentRow,
} from '#tools/resolve-row.js'
import { ToolError } from '#tools/result.js'
import { TreeKindSchema } from '#tools/tree-kind.js'

export type VariantRow = ResultOf<typeof VariantRowFragment>

export const DOCUMENT_STATUSES = [
  'draft',
  'changed',
  'published',
] as const satisfies DocumentStatus[]

export const WINDOW_NEVER_SERVES =
  '`endAt` must be after `startAt`; that window would never serve.'

export function isWindowOrdered(
  startAt?: string | null,
  endAt?: string | null,
) {
  return !startAt || !endAt || Date.parse(endAt) > Date.parse(startAt)
}

export function scheduleWindowRule<
  Schema extends z.ZodType<{ startAt?: string | null; endAt?: string | null }>,
>(schema: Schema) {
  return schema.refine((v) => isWindowOrdered(v.startAt, v.endAt), {
    message: WINDOW_NEVER_SERVES,
  })
}

export const VariantSummarySchema = z.object({
  variantId: z.string(),
  displayName: z.string(),
  startAt: z.string().nullish(),
  endAt: z.string().nullish(),
  status: z.enum(DOCUMENT_STATUSES),
  isBaseline: z
    .boolean()
    .describe(
      'Set on the lowest-`orderIndex` row, which holds the baseline content.',
    ),
})

export type VariantSummary = z.infer<typeof VariantSummarySchema>

/** Ordered as `baseline_variant_id` picks, so row 0 is the baseline. */
export function variantsOf(node: ResolvedTreeRow | null | undefined) {
  const rows =
    node && 'document' in node
      ? (node.document?.documentVariants?.nodes ?? [])
      : []
  return rows.flatMap((row, index) =>
    row
      ? [
          {
            variantId: row.rowId,
            displayName: row.displayName,
            startAt: row.startAt,
            endAt: row.endAt,
            status: row.status,
            isBaseline: index === 0,
          },
        ]
      : [],
  )
}

/** Refuses a foreign variant rather than falling back: that would edit the wrong room. */
export function selectVariant(
  variants: readonly VariantSummary[],
  requested: string | undefined,
  defaultVariantId: string,
) {
  if (!requested) return defaultVariantId
  if (variants.some((variant) => variant.variantId === requested)) {
    return requested
  }
  const known = variants
    .map((variant) => `${variant.variantId} (${variant.displayName})`)
    .join(', ')
  throw new ToolError(
    `Variant "${requested}" does not belong to this document. Its variants are: ${known || '(none)'}.`,
  )
}

export const variantTargetShape = (verb: 'read' | 'edit' | 'render') => ({
  rowId: z.string().describe('Tree row id, as returned by find_documents.'),
  kind: TreeKindSchema.optional(),
  variant: z
    .string()
    .optional()
    .describe(
      `Variant id to ${verb}, from the \`variants\` get_document reports. Omit for the variant the editor opens.`,
    ),
})

type VariantTargetInput = z.infer<
  z.ZodObject<ReturnType<typeof variantTargetShape>>
>

/** The variant asked for, or the one the editor opens. */
export const variantIdOf = (row: DocumentRow, requested: string | undefined) =>
  selectVariant(variantsOf(row.node), requested, row.variantId)

/** The room a row's document lives in. */
export async function resolveVariantTarget(
  gql: GraphQLClient,
  { rowId, kind = 'page', variant }: VariantTargetInput,
) {
  const row = await resolveDocumentRow(gql, rowId, kind)
  return { documentId: row.documentId, variantId: variantIdOf(row, variant) }
}
