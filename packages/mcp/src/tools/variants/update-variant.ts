import { z } from 'zod'

import type { GraphQLClient } from '../../graphql/client.js'
import type { ToolServer } from '../guard.js'

import {
  UpdateDocumentVariantSettingsMutation,
  VariantSettingsQuery,
} from '../../graphql/operations.js'
import { errorResult, jsonResult } from '../result.js'
import {
  type VariantRow,
  VariantSummarySchema,
  WINDOW_NEVER_SERVES,
  isWindowOrdered,
} from './resolve.js'

const DESCRIPTION = [
  'Rename or reschedule an unpublished draft variant, addressed by the',
  'variant id that create_variant or get_document returned. Omitted fields',
  'keep their value; pass null for `startAt` or `endAt` to clear that bound.',
  'Published variants are rescheduled in the editor by someone who can',
  'publish — this tool refuses them.',
].join(' ')

const InputSchema = z.object({
  variantId: z
    .string()
    .describe('Variant id, as returned by create_variant or get_document.'),
  displayName: z
    .string()
    .min(1)
    .optional()
    .describe('New name shown in the editor’s variant switcher. Omit to keep.'),
  startAt: z.iso
    .datetime({ offset: true })
    .nullable()
    .optional()
    .describe(
      'ISO 8601 instant the published variant starts serving. Omit to keep, null to clear.',
    ),
  endAt: z.iso
    .datetime({ offset: true })
    .nullable()
    .optional()
    .describe(
      'ISO 8601 instant the variant stops serving (exclusive, must be after `startAt`). Omit to keep, null to clear.',
    ),
})

export type UpdateVariantInput = z.infer<typeof InputSchema>

const OutputSchema = VariantSummarySchema.omit({ isBaseline: true })

function mergedBound(
  submitted: string | null | undefined,
  current: string | null | undefined,
): string | null {
  if (submitted === null) return null
  return submitted ?? current ?? null
}

function effectiveWindowRefusal(
  input: UpdateVariantInput,
  current: { startAt?: string | null; endAt?: string | null },
) {
  const startAt = mergedBound(input.startAt, current.startAt)
  const endAt = mergedBound(input.endAt, current.endAt)
  if (isWindowOrdered(startAt, endAt)) return null
  return errorResult(`${WINDOW_NEVER_SERVES} Nothing was changed.`)
}

function updateVariables(input: UpdateVariantInput) {
  return {
    variantId: input.variantId,
    displayName: input.displayName ?? null,
    startAt: input.startAt ?? null,
    endAt: input.endAt ?? null,
    clearStart: input.startAt === null,
    clearEnd: input.endAt === null,
  }
}

function variantSummary(variant: VariantRow) {
  return {
    variantId: variant.rowId,
    displayName: variant.displayName,
    startAt: variant.startAt ?? null,
    endAt: variant.endAt ?? null,
    status: variant.status,
  }
}

export function registerUpdateVariantTool(
  server: ToolServer,
  gql: GraphQLClient,
) {
  server.registerTool(
    'update_variant',
    {
      title: 'Update variant',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      const data = await gql(VariantSettingsQuery, {
        variantId: input.variantId,
      })
      const current = data.documentVariant
      if (!current) {
        return errorResult(`No variant "${input.variantId}".`)
      }
      if (current.status !== 'draft') {
        return errorResult(
          'Only unpublished draft variants can be updated here; published variants are rescheduled in the editor by someone who can publish. Nothing was changed.',
        )
      }
      const refusal = effectiveWindowRefusal(input, current)
      if (refusal) return refusal

      const result = await gql(
        UpdateDocumentVariantSettingsMutation,
        updateVariables(input),
      )
      const updated = result.updateDocumentVariantSettings?.result
      if (!updated) {
        return errorResult('The variant was not updated; nothing changed.')
      }
      return jsonResult(variantSummary(updated))
    },
  )
}
