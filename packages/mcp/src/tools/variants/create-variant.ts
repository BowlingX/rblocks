import { nextOrderIndex } from '@rblocks/core/cms/tree-order'
import { z } from 'zod'

import type { GraphQLClient } from '../../graphql/client.js'
import type { ToolServer } from '../guard.js'

import {
  CreateDocumentVariantMutation,
  HighestVariantOrderQuery,
  ResolvePageQuery,
  ResolveSymbolQuery,
} from '../../graphql/operations.js'
import { errorResult, jsonResult } from '../result.js'
import { DOCUMENT_STATUSES, scheduleWindowRule } from './resolve.js'

const DESCRIPTION = [
  'Add a scheduled variant to a page or symbol, seeded with a copy of the',
  "baseline's content, and return its id for get_document and edit_document.",
  'The variant is a draft: it serves nobody until it is published. Its window —',
  '`startAt`/`endAt`, deciding when the published variant serves — may be set',
  'here at creation and adjusted with update_variant while it stays a draft;',
  'published variants are rescheduled in the editor by someone who can publish.',
].join(' ')

const InputSchema = scheduleWindowRule(
  z.object({
    rowId: z.string().describe('Tree row id, as returned by find_documents.'),
    kind: z
      .enum(['page', 'symbol'])
      .optional()
      .describe('Which tree the row belongs to. Defaults to pages.'),
    displayName: z
      .string()
      .min(1)
      .describe('Name shown in the editor’s variant switcher.'),
    startAt: z.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        'ISO 8601 instant the published variant starts serving. Omit for no lower bound.',
      ),
    endAt: z.iso
      .datetime({ offset: true })
      .optional()
      .describe(
        'ISO 8601 instant the variant stops serving (exclusive). Must be after `startAt`.',
      ),
  }),
)

export type CreateVariantInput = z.infer<typeof InputSchema>

const OutputSchema = z.object({
  rowId: z.string(),
  variantId: z
    .string()
    .describe('Pass this as `variant` to get_document and edit_document.'),
  displayName: z.string(),
  startAt: z.string().nullable(),
  endAt: z.string().nullable(),
  status: z.enum(DOCUMENT_STATUSES),
})

function documentIdOf(node: unknown): string | undefined {
  if (typeof node !== 'object' || node === null) return undefined
  return (node as { documentId?: string | null }).documentId ?? undefined
}

async function resolveDocumentId(
  gql: GraphQLClient,
  input: CreateVariantInput,
) {
  if (input.kind === 'symbol') {
    const data = await gql(ResolveSymbolQuery, { rowId: input.rowId })
    return documentIdOf(data.symbolTrees?.nodes?.[0])
  }
  const data = await gql(ResolvePageQuery, { rowId: input.rowId })
  return documentIdOf(data.documentTrees?.nodes?.[0])
}

/** Variants order by the same fractional keys as tree siblings, and collide the same way. */
async function nextVariantOrderIndex(gql: GraphQLClient, documentId: string) {
  const data = await gql(HighestVariantOrderQuery, { documentId })
  const highest = data.documentVariants?.nodes?.[0]?.orderIndex
  return nextOrderIndex(highest ? [highest] : [])
}

export function registerCreateVariantTool(
  server: ToolServer,
  gql: GraphQLClient,
) {
  server.registerTool(
    'create_variant',
    {
      title: 'Create variant',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      const documentId = await resolveDocumentId(gql, input)
      if (!documentId) {
        return errorResult(
          `No ${input.kind ?? 'page'} for row "${input.rowId}". If this row came from a different tree, pass \`kind\`.`,
        )
      }

      const data = await gql(CreateDocumentVariantMutation, {
        documentId,
        variantId: crypto.randomUUID(),
        displayName: input.displayName,
        orderIndex: await nextVariantOrderIndex(gql, documentId),
        startAt: input.startAt ?? null,
        endAt: input.endAt ?? null,
      })
      const created = data.createDocumentVariant?.result
      if (!created) {
        return errorResult('The variant was not created; nothing changed.')
      }
      return jsonResult({
        rowId: input.rowId,
        variantId: created.rowId,
        displayName: created.displayName,
        startAt: created.startAt ?? null,
        endAt: created.endAt ?? null,
        status: created.status,
      })
    },
  )
}
