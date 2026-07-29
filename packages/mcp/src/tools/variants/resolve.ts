import type { ResultOf } from '@graphql-typed-document-node/core'

import { VariantRowFragment } from '../../graphql/operations.js'
import { ToolError } from '../tool-error.js'

type VariantRow = ResultOf<typeof VariantRowFragment>

export interface VariantSummary {
  variantId: string
  displayName: VariantRow['displayName']
  startAt: VariantRow['startAt']
  endAt: VariantRow['endAt']
  status: VariantRow['status']
  /** The lowest-`orderIndex` row, which holds the document's baseline content. */
  isBaseline: boolean
}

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
