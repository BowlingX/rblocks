import type { McpServer } from '@modelcontextprotocol/server'

import { encodeBlankDocBase64 } from '@rblocks/core/cms'
import { z } from 'zod'

import type { GraphQLClient } from '../graphql/client.js'
import type { DocumentTypeDescriptor } from '../registry/document-types.js'

import {
  AddTemplateNodeMutation,
  AddTreeNodeMutation,
  CreateDocumentMutation,
  CreateSymbolMutation,
} from '../graphql/operations.js'
import { errorResult, jsonResult } from './result.js'

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9._~-]*[a-z0-9])?$/u

const DESCRIPTION = [
  'Create an empty page, symbol or template and place it in its tree.',
  'Returns the row id to pass to get_document and edit_document.',
  'The document is created with no content — add components with edit_document.',
  'A page or template carries a `type` from list_document_types; a symbol has none.',
].join(' ')

const InputSchema = z.object({
  kind: z
    .enum(['page', 'symbol', 'template'])
    .describe('Which tree the document belongs to.'),
  name: z.string().min(1).describe('Display name shown in the editor tree.'),
  slug: z
    .string()
    .regex(SLUG_PATTERN)
    .describe(
      'URL-friendly identifier, unique among siblings. Lowercase alphanumerics plus . _ ~ -, starting and ending alphanumeric.',
    ),
  parentId: z
    .string()
    .optional()
    .describe('Parent folder row id. Omit to create at the tree root.'),
  type: z
    .string()
    .optional()
    .describe(
      'Document type from list_document_types. Pages and templates only.',
    ),
})

type CreateInput = z.infer<typeof InputSchema>

function validateType(
  input: CreateInput,
  documentTypes: DocumentTypeDescriptor[],
): string | null {
  if (input.kind === 'symbol') {
    return input.type ? 'Symbols have no document type; omit `type`.' : null
  }
  if (!input.type) return null
  const known = documentTypes.map((entry) => entry.type)
  if (known.includes(input.type)) return null
  return `Unknown document type "${input.type}". Known types: ${known.join(', ') || '(none configured)'}`
}

async function createPage(gql: GraphQLClient, input: CreateInput) {
  const documentId = crypto.randomUUID()
  await gql(CreateDocumentMutation, {
    rowId: documentId,
    data: encodeBlankDocBase64(input.type),
  })
  const data = await gql(AddTreeNodeMutation, {
    parentId: input.parentId ?? null,
    slug: input.slug,
    documentId,
    orderIndex: 'a0',
    name: input.name,
    type: input.type ?? null,
  })
  return { documentId, node: data.addTreeNode?.result }
}

async function createTemplate(gql: GraphQLClient, input: CreateInput) {
  const documentId = crypto.randomUUID()
  await gql(CreateDocumentMutation, {
    rowId: documentId,
    data: encodeBlankDocBase64(input.type),
  })
  const data = await gql(AddTemplateNodeMutation, {
    parentId: input.parentId ?? null,
    slug: input.slug,
    documentId,
    orderIndex: 'a0',
    name: input.name,
  })
  return { documentId, node: data.addTemplateNode?.result }
}

async function createSymbol(gql: GraphQLClient, input: CreateInput) {
  const documentId = crypto.randomUUID()
  const data = await gql(CreateSymbolMutation, {
    symbolId: documentId,
    data: encodeBlankDocBase64(),
    name: input.name,
    slug: input.slug,
    parentId: input.parentId ?? null,
  })
  return { documentId, node: data.createSymbolWithDocument?.result }
}

const CREATE_BY_KIND = {
  page: createPage,
  template: createTemplate,
  symbol: createSymbol,
} as const

export function registerCreateDocumentTool(
  server: McpServer,
  gql: GraphQLClient,
  documentTypes: DocumentTypeDescriptor[],
) {
  server.registerTool(
    'create_document',
    {
      title: 'Create document',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input: CreateInput) => {
      const typeError = validateType(input, documentTypes)
      if (typeError) return errorResult(typeError)

      // The content row must commit before anything opens its collaboration
      // room: the server refuses a room whose variant row does not exist.
      const created = await CREATE_BY_KIND[input.kind](gql, input)
      if (!created.node) {
        return errorResult(
          `Created the ${input.kind} content but the tree node was not returned; it may be orphaned.`,
        )
      }
      return jsonResult({
        kind: input.kind,
        documentId: created.documentId,
        rowId: created.node.rowId,
        slug: created.node.slug,
        slugPath: created.node.slugPath,
      })
    },
  )
}
