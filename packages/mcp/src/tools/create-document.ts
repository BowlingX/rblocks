import { encodeBlankDocBase64 } from '@rblocks/core/cms'
import { nextOrderIndex } from '@rblocks/core/cms/tree-order'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { DocumentTypeDescriptor } from '#registry/document-types.js'

import {
  AddTemplateNodeMutation,
  AddTreeNodeMutation,
  CreateDocumentFromTemplateMutation,
  CreateDocumentMutation,
  CreateSymbolMutation,
} from '#graphql/operations.js'

import type { ToolServer } from './guard.js'

import { documentIdOf, resolveTreeRow } from './resolve-row.js'
import { errorResult, jsonResult } from './result.js'
import { HOMEPAGE_SLUG_RULE, pageSlugSchema, SLUG_DESCRIPTION } from './slug.js'
import { ToolError } from './tool-error.js'
import { TreeKindSchema } from './tree-kind.js'
import { TREES } from './trees/descriptors.js'

const DESCRIPTION = [
  'Create an empty page, symbol or template in its tree and return the row id',
  'for get_document and edit_document. A page takes either a `type` from',
  'list_document_types or `fromTemplate`, which starts it as a copy of that',
  'template and inherits its type. Templates require a `type`; symbols take',
  'neither. A root page with an empty `slug` becomes the homepage (`/`).',
].join(' ')

const PAGE_SOURCE_RULE = 'A page takes exactly one of `type` or `fromTemplate`.'

const KindSchema = TreeKindSchema.describe(
  'Which tree the document belongs to.',
)

const placement = {
  name: z.string().min(1).describe('Display name shown in the editor tree.'),
  parentId: z
    .string()
    .optional()
    .describe('Parent folder row id. Omit to create at the tree root.'),
}

const nonEmptySlug = pageSlugSchema.min(1, HOMEPAGE_SLUG_RULE)

export function createDocumentInputSchema(
  documentTypes: DocumentTypeDescriptor[],
) {
  const typeNames = documentTypes.map((entry) => entry.type)
  const typed = typeNames.length > 0
  const type = (typed ? z.enum(typeNames) : z.never().optional()).describe(
    'Document type from list_document_types.',
  )
  const advertised = z.object({
    kind: KindSchema,
    ...placement,
    slug: pageSlugSchema.describe(
      `${SLUG_DESCRIPTION} Empty only for the homepage: a page without \`parentId\`.`,
    ),
    type: type.optional(),
    fromTemplate: z
      .string()
      .min(1)
      .optional()
      .describe('Template row id (find_documents with `kind: "template"`).'),
  })
  const page = advertised
    .extend({ kind: z.literal('page') })
    .refine(
      (input) =>
        !typed ||
        (input.type === undefined) !== (input.fromTemplate === undefined),
      PAGE_SOURCE_RULE,
    )
    .refine((input) => input.slug !== '' || !input.parentId, {
      message: HOMEPAGE_SLUG_RULE,
      path: ['slug'],
    })
  const template = z.strictObject({
    kind: z.literal('template'),
    ...placement,
    slug: nonEmptySlug,
    type,
  })
  const symbol = z.strictObject({
    kind: z.literal('symbol'),
    ...placement,
    slug: nonEmptySlug,
  })
  return advertised.pipe(z.discriminatedUnion('kind', [page, template, symbol]))
}

export type CreateDocumentInputSchema = ReturnType<
  typeof createDocumentInputSchema
>

export type CreateDocumentInput = z.input<CreateDocumentInputSchema>

type CreateDocumentArgs = z.output<CreateDocumentInputSchema>

type ArgsOf<Kind extends CreateDocumentArgs['kind']> = Extract<
  CreateDocumentArgs,
  { kind: Kind }
>

async function templateDocumentId(gql: GraphQLClient, rowId: string) {
  const documentId = documentIdOf(await resolveTreeRow(gql, rowId, 'template'))
  if (!documentId) {
    throw new ToolError(
      `No template for row "${rowId}". find_documents with \`kind: "template"\` reports the row ids of the templates this project defines.`,
    )
  }
  return documentId
}

async function seedContent(
  gql: GraphQLClient,
  input: ArgsOf<'page'>,
  documentId: string,
) {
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
  return data.createDocumentFromTemplate?.result?.type ?? null
}

async function createPage(gql: GraphQLClient, input: ArgsOf<'page'>) {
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

async function createTemplate(gql: GraphQLClient, input: ArgsOf<'template'>) {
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

async function createSymbol(gql: GraphQLClient, input: ArgsOf<'symbol'>) {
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

function createByKind(gql: GraphQLClient, input: CreateDocumentArgs) {
  switch (input.kind) {
    case 'page':
      return createPage(gql, input)
    case 'template':
      return createTemplate(gql, input)
    case 'symbol':
      return createSymbol(gql, input)
  }
}

const OutputSchema = z.object({
  kind: KindSchema,
  documentId: z
    .string()
    .describe('What a stored `$link` carries; not an input to any tool.'),
  rowId: z
    .string()
    .describe('The id every other tool takes for this document.'),
  slug: z.string(),
  slugPath: z.string(),
})

export function registerCreateDocumentTool(
  server: ToolServer,
  gql: GraphQLClient,
  inputSchema: CreateDocumentInputSchema,
) {
  server.registerTool(
    'create_document',
    {
      title: 'Create document',
      description: DESCRIPTION,
      inputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      // The content row must commit before anything opens its collaboration
      // room: the server refuses a room whose variant row does not exist.
      const created = await createByKind(gql, input)
      const node = created.node
      if (node?.slug == null || node.slugPath == null) {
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
