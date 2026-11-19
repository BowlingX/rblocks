import type { Page } from '@rblocks/core/content'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import { failureMessage } from '@rblocks/core/cms/static'
import {
  createCollectionBatchReader,
  createDocumentBatchReader,
} from '@rblocks/core/content'
import { UNIQUE_QUERIES_MAX } from '@rblocks/core/internal/fields/list-field/resolver.js'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { jsonResult, ToolError } from '#tools/result.js'

import { type ListPage, ListPagesSchema } from './target.js'
import { registerAppOnlyTool } from './ui-meta.js'

const PAGING = {
  fields: z.array(z.string()).nullish(),
  where: z.record(z.string(), z.unknown()).optional(),
  orderBy: z.string().nullish(),
  direction: z.enum(['asc', 'desc']).optional(),
  first: z.int().optional(),
  after: z.string().nullish(),
}

const ExpandSchema = z.union([
  z.string(),
  z.strictObject({ path: z.string(), fields: z.array(z.string()).nullish() }),
])

export const ReadListsInputSchema = z.strictObject({
  drafts: z.boolean().describe('False reads what is published.'),
  context: z
    .strictObject({
      at: z.string().nullish(),
      variants: z.array(z.string()).max(100).optional(),
    })
    .optional()
    .describe('The variant each page shows; documents only.'),
  collections: z
    .array(
      z.strictObject({
        collection: z.string(),
        ...PAGING,
        search: z.string().optional(),
        expand: z.array(ExpandSchema).optional(),
      }),
    )
    .max(UNIQUE_QUERIES_MAX)
    .default([]),
  documents: z
    .array(
      z.strictObject({
        ...PAGING,
        expand: z.array(z.literal('$ancestors')).optional(),
      }),
    )
    .max(UNIQUE_QUERIES_MAX)
    .default([]),
})

export interface ReadListsDeps {
  gql: GraphQLClient
  collectionRegistry: CollectionRegistry
  documentTypeRegistry: DocumentTypeRegistry
}

function pagesOf(settled: PromiseSettledResult<Page<unknown>>[]): ListPage[] {
  return settled.map((result) =>
    result.status === 'fulfilled'
      ? result.value
      : { error: failureMessage(result.reason) },
  )
}

/** The preview app reads collection and document fields as the caller this way, so drafts show as they do in the editor. */
export function registerReadListsTool(server: ToolServer, deps: ReadListsDeps) {
  registerAppOnlyTool(
    server,
    'read_render_lists',
    {
      title: 'Read render lists',
      description:
        'Used by the preview app: reads the collection items and pages that collection and document fields of a preview show. Not for the model.',
      inputSchema: ReadListsInputSchema,
      outputSchema: ListPagesSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ drafts, context, collections, documents }) => {
      const unknown = collections.find(
        ({ collection }) => !Object.hasOwn(deps.collectionRegistry, collection),
      )
      if (unknown) {
        throw new ToolError(
          `The app defines no collection "${unknown.collection}".`,
        )
      }
      const source = { request: deps.gql }
      const [collectionPages, documentPages] = await Promise.all([
        createCollectionBatchReader(source, deps.collectionRegistry, {
          drafts,
        })(collections),
        createDocumentBatchReader(source, deps.documentTypeRegistry, {
          drafts,
          context,
        })(documents),
      ])
      return jsonResult(
        {
          collections: pagesOf(collectionPages),
          documents: pagesOf(documentPages),
        },
        'Lists delivered to the preview app.',
      )
    },
  )
}
