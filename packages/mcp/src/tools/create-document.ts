import { encodeBlankDocBase64 } from '@rblocks/core/cms'
import { nextOrderIndex } from '@rblocks/core/cms/tree-order'
import { z } from 'zod'

import type { GraphQLClient } from '../graphql/client.js'
import type { DocumentTypeDescriptor } from '../registry/document-types.js'
import type { ToolServer } from './guard.js'

import {
  AddTemplateNodeMutation,
  AddTreeNodeMutation,
  CreateDocumentFromTemplateMutation,
  CreateDocumentMutation,
  CreateSymbolMutation,
  ResolveTemplateQuery,
} from '../graphql/operations.js'
import { errorResult, jsonResult } from './result.js'
import { SLUG_DESCRIPTION, SLUG_PATTERN } from './slug.js'
import { ToolError } from './tool-error.js'
import { TREES } from './trees/descriptors.js'

const DESCRIPTION = [
  'Create an empty page, symbol or template and place it in its tree.',
  'Returns the row id to pass to get_document and edit_document.',
  'The document is created with no content — add components with edit_document.',
  'A page or template carries a `type` from list_document_types; a symbol has none.',
  'Pass `fromTemplate` a template row id to start the page as a copy of that',
  "template's content instead, inheriting its type.",
].join(' ')

const InputSchema = z.object({
  kind: z
    .enum(['page', 'symbol', 'template'])
    .describe('Which tree the document belongs to.'),
  name: z.string().min(1).describe('Display name shown in the editor tree.'),
  slug: z.string().regex(SLUG_PATTERN).describe(SLUG_DESCRIPTION),
  parentId: z
    .string()
    .optional()
    .describe('Parent folder row id. Omit to create at the tree root.'),
  type: z
    .string()
    .optional()
    .describe(
      'Document type from list_document_types. Pages and templates only, and optional when `fromTemplate` is given.',
    ),
  fromTemplate: z
    .string()
    .optional()
    .describe(
      'Template tree row id, as find_documents with `kind: "template"` reports. Starts the page as a copy of that template instead of empty. Pages only.',
    ),
})

export type CreateDocumentInput = z.infer<typeof InputSchema>

function validateType(
  input: CreateDocumentInput,
  documentTypes: DocumentTypeDescriptor[],
): string | null {
  if (input.fromTemplate && input.kind !== 'page') {
    return `Only a page can be created from a template; \`kind\` was "${input.kind}".`
  }
  if (input.kind === 'symbol') {
    return input.type ? 'Symbols have no document type; omit `type`.' : null
  }
  if (!input.type) return null
  const known = documentTypes.map((entry) => entry.type)
  if (known.includes(input.type)) return null
  return `Unknown document type "${input.type}". Known types: ${known.join(', ') || '(none configured)'}`
}

async function templateDocumentId(gql: GraphQLClient, rowId: string) {
  const data = await gql(ResolveTemplateQuery, { rowId })
  const node = data.templateTrees?.nodes?.[0]
  const documentId =
    node && 'documentId' in node ? (node.documentId ?? null) : null
  if (!documentId) {
    throw new ToolError(
      `No template for row "${rowId}". find_documents with \`kind: "template"\` reports the row ids of the templates this project defines.`,
    )
  }
  return documentId
}

/** A templated page inherits the template's type unless the caller names one. */
async function seedContent(
  gql: GraphQLClient,
  input: CreateDocumentInput,
  documentId: string,
): Promise<string | null> {
  if (!input.fromTemplate) {
    await gql(CreateDocumentMutation, {
      rowId: documentId,
      data: encodeBlankDocBase64(input.type),
    })
    return input.type ?? null
  }
  const data = await gql(CreateDocumentFromTemplateMutation, {
    rowId: documentId,
    templateId: await templateDocumentId(gql, input.fromTemplate),
  })
  return input.type ?? data.createDocumentFromTemplate?.result?.type ?? null
}

async function createPage(gql: GraphQLClient, input: CreateDocumentInput) {
  const parentId = input.parentId ?? null
  const orderIndex = nextOrderIndex(await TREES.page.childOrders(gql, parentId))
  const documentId = crypto.randomUUID()
  const type = await seedContent(gql, input, documentId)
  const data = await gql(AddTreeNodeMutation, {
    parentId,
    slug: input.slug,
    documentId,
    orderIndex,
    name: input.name,
    type,
  })
  return { documentId, node: data.addTreeNode?.result }
}

async function createTemplate(gql: GraphQLClient, input: CreateDocumentInput) {
  const parentId = input.parentId ?? null
  const orderIndex = nextOrderIndex(
    await TREES.template.childOrders(gql, parentId),
  )
  const documentId = crypto.randomUUID()
  await gql(CreateDocumentMutation, {
    rowId: documentId,
    data: encodeBlankDocBase64(input.type),
  })
  const data = await gql(AddTemplateNodeMutation, {
    parentId,
    slug: input.slug,
    documentId,
    orderIndex,
    name: input.name,
  })
  return { documentId, node: data.addTemplateNode?.result }
}

async function createSymbol(gql: GraphQLClient, input: CreateDocumentInput) {
  const parentId = input.parentId ?? null
  const orderIndex = nextOrderIndex(
    await TREES.symbol.childOrders(gql, parentId),
  )
  const documentId = crypto.randomUUID()
  const data = await gql(CreateSymbolMutation, {
    symbolId: documentId,
    data: encodeBlankDocBase64(),
    name: input.name,
    slug: input.slug,
    parentId,
    orderIndex,
  })
  return { documentId, node: data.createSymbolWithDocument?.result }
}

const CREATE_BY_KIND = {
  page: createPage,
  template: createTemplate,
  symbol: createSymbol,
} as const

const OutputSchema = z.object({
  kind: InputSchema.shape.kind,
  documentId: z.string(),
  rowId: z.string(),
  slug: z.string(),
  slugPath: z.string(),
})

export function registerCreateDocumentTool(
  server: ToolServer,
  gql: GraphQLClient,
  documentTypes: DocumentTypeDescriptor[],
) {
  server.registerTool(
    'create_document',
    {
      title: 'Create document',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      const typeError = validateType(input, documentTypes)
      if (typeError) return errorResult(typeError)

      // The content row must commit before anything opens its collaboration
      // room: the server refuses a room whose variant row does not exist.
      const created = await CREATE_BY_KIND[input.kind](gql, input)
      const node = created.node
      if (!node?.slug || !node.slugPath) {
        return errorResult(
          `Created the ${input.kind} content but the tree node was not returned; it may be orphaned.`,
        )
      }
      return jsonResult({
        kind: input.kind,
        documentId: created.documentId,
        rowId: node.rowId,
        slug: node.slug,
        slugPath: node.slugPath,
      })
    },
  )
}
