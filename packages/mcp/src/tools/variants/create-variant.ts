import { hasErrorCode } from '@rblocks/core/cms'
import { nextOrderIndex } from '@rblocks/core/cms/tree-order'
import { ErrorCode } from '@rblocks/core/errors'
import * as z from 'zod'

import type { McpCreateDocumentVariantMutationVariables } from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import {
  CreateDocumentVariantMutation,
  HighestVariantOrderQuery,
} from '#graphql/operations.js'
import {
  documentIdOf,
  folderRowText,
  resolveTreeRow,
  unknownRowText,
} from '#tools/resolve-row.js'
import { errorResult, jsonResult, ToolError } from '#tools/result.js'

import { DOCUMENT_STATUSES, scheduleWindowRule } from './resolve.js'

const DESCRIPTION = [
  'Add a scheduled variant to a page or symbol, seeded from the baseline, and',
  'return its id for get_document and edit_document. It is a draft that serves',
  'nobody until published; its `startAt`/`endAt` window can be set here and',
  'changed with update_variant while it stays a draft.',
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

async function resolveDocumentId(
  gql: GraphQLClient,
  input: CreateVariantInput,
) {
  const kind = input.kind ?? 'page'
  const node = await resolveTreeRow(gql, input.rowId, kind)
  if (!node) throw new ToolError(unknownRowText(kind, input.rowId))
  const documentId = documentIdOf(node)
  if (!documentId) throw new ToolError(folderRowText(input.rowId))
  return documentId
}

/** Variants order by the same fractional keys as tree siblings, and collide the same way. */
async function nextVariantOrderIndex(gql: GraphQLClient, documentId: string) {
  const data = await gql(HighestVariantOrderQuery, { documentId })
  const highest = data.documentVariants?.nodes?.[0]?.orderIndex
  return nextOrderIndex(highest ? [highest] : [])
}

const VARIANT_LIMIT_TEXT =
  'This document holds 100 variants, the most it can. Rename or reschedule a draft one with update_variant, or delete one in the editor.'

async function createDocumentVariant(
  gql: GraphQLClient,
  variables: McpCreateDocumentVariantMutationVariables,
) {
  try {
    return await gql(CreateDocumentVariantMutation, variables)
  } catch (error) {
    if (hasErrorCode(error, ErrorCode.VariantLimit)) {
      throw new ToolError(VARIANT_LIMIT_TEXT)
    }
    throw error
  }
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

      const data = await createDocumentVariant(gql, {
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
