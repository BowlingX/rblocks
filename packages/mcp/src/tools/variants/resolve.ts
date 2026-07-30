import type { ResultOf } from '@graphql-typed-document-node/core'

import { z } from 'zod'

import type { DocumentStatus } from '../../gql/graphql.js'

import { VariantRowFragment } from '../../graphql/operations.js'
import { ToolError } from '../tool-error.js'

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
>(schema: Schema): Schema {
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

interface WithVariants {
  document?: {
    documentVariants?: { nodes: readonly (VariantRow | null)[] } | null
  } | null
}

/** Ordered as `baseline_variant_id` picks, so row 0 is the baseline. */
export function variantsOf(node: unknown): VariantSummary[] {
  if (typeof node !== 'object' || node === null) return []
  const nodes = (node as WithVariants).document?.documentVariants?.nodes ?? []
  return nodes.flatMap((row, index) =>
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

/**
 * Refuses a foreign variant rather than falling back the way
 * `resolveActiveOrDraftVariant` does — that would edit the wrong room.
 */
export function selectVariant(
  variants: readonly VariantSummary[],
  requested: string | undefined,
  defaultVariantId: string,
): string {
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
