import type { PgClient } from 'postgraphile/@dataplan/pg'

import { sideEffectWithPgClientTransaction } from 'postgraphile/@dataplan/pg'
import { access, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'
import * as z from 'zod'

import type {
  CreatePageInput,
  CreateSymbolInput,
  CreateTemplateInput,
  TreeKind,
} from '#gql-types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { invalidInput, parse } from '#pg/plugins/validation.js'

import { seedDocument } from './seed.js'

const typeDefs = gql`
  input CreatePageInput {
    """
    Id of the new document; null generates one.
    """
    documentId: UUID
    """
    Page or folder to create the page under; null creates it at the root.
    """
    parentId: UUID
    """
    Empty only for the homepage, a page at the root.
    """
    slug: String!
    name: String!
    """
    Fractional sibling key; null places the page after the last child of its parent.
    """
    orderIndex: String
    """
    Document type of a blank page. A page from a template takes the template's type.
    """
    type: String
    """
    Document id of the template whose content and properties the page starts from.
    """
    templateId: UUID
    """
    Values of the properties to set, over the template's. The app validates them against its document type; the backend stores them as given.
    """
    properties: JSON
    """
    Top-level properties to set, default the keys of \`properties\`; a named property \`properties\` lacks is removed.
    """
    fields: [String!]
  }

  input CreateTemplateInput {
    """
    Id of the new document; null generates one.
    """
    documentId: UUID
    """
    Folder to create the template in; null creates it at the root.
    """
    parentId: UUID
    slug: String!
    name: String!
    """
    Fractional sibling key; null places the template after the last child of its parent.
    """
    orderIndex: String
    """
    Document type of a blank template. A template from another one takes its type.
    """
    type: String
    """
    Document id of the template whose content and properties the new one starts from.
    """
    templateId: UUID
    """
    Values of the properties to set, over the template's. The app validates them against its document type; the backend stores them as given.
    """
    properties: JSON
    """
    Top-level properties to set, default the keys of \`properties\`; a named property \`properties\` lacks is removed.
    """
    fields: [String!]
  }

  input CreateSymbolInput {
    """
    Id of the new document; null generates one.
    """
    documentId: UUID
    """
    Folder to create the symbol in; null creates it at the root.
    """
    parentId: UUID
    slug: String!
    name: String!
    """
    Fractional sibling key; null places the symbol after the last child of its parent.
    """
    orderIndex: String
  }

  type CreatePagePayload {
    """
    The new page; null when the token may not read it, as with \`content_write\` alone.
    """
    result: DocumentTree
    """
    Id of the page's tree node.
    """
    id: UUID!
    documentId: UUID!
  }

  type CreateTemplatePayload {
    """
    The new template; null when the token may not read it, as with \`content_write\` alone.
    """
    result: TemplateTree
    """
    Id of the template's tree node.
    """
    id: UUID!
    documentId: UUID!
  }

  type CreateSymbolPayload {
    """
    The new symbol; null when the token may not read it, as with \`content_write\` alone.
    """
    result: SymbolTree
    """
    Id of the symbol's tree node.
    """
    id: UUID!
    documentId: UUID!
  }

  extend type Mutation {
    """
    Creates a page with its document and first draft in one transaction, blank with a \`type\` or from a template, so a refused slug leaves nothing behind. Needs \`content_write\`.
    """
    createPage(input: CreatePageInput!): CreatePagePayload
    """
    Creates a template with its document and first draft in one transaction, blank with a \`type\` or from another template. Needs \`content_write\`.
    """
    createTemplate(input: CreateTemplateInput!): CreateTemplatePayload
    """
    Creates an empty symbol with its document in one transaction. Needs \`content_write\`.
    """
    createSymbol(input: CreateSymbolInput!): CreateSymbolPayload
  }
`

const PropertiesSchema = z.record(z.string(), z.unknown())

type CreateInput = CreateSymbolInput &
  Pick<CreatePageInput, 'type' | 'templateId' | 'properties' | 'fields'>

async function templateState(client: PgClient, templateId: string) {
  const { rows } = await client.query<{ data: Buffer | null }>({
    text: 'select app_private.template_seed($1) as data',
    values: [templateId],
  })
  const state = rows[0]?.data
  if (!state) {
    throw invalidInput([
      { path: ['templateId'], message: 'This template does not exist' },
    ])
  }
  return state
}

async function seedOf(client: PgClient, input: CreateInput) {
  const { type, templateId } = input
  if (type != null && templateId != null) {
    throw invalidInput([
      { path: ['type'], message: 'A document from a template takes its type' },
    ])
  }
  const properties = parse(PropertiesSchema, input.properties ?? {})
  return seedDocument({
    state: templateId ? await templateState(client, templateId) : null,
    type: type ?? null,
    properties,
    fields: input.fields ?? Object.keys(properties),
  })
}

const createIn =
  (tree: Exclude<TreeKind, 'asset'>) =>
  async (client: PgClient, input: CreateInput) => {
    const seed = await seedOf(client, input)
    const { rows } = await client.query<{ id: string; documentId: string }>({
      text: `select app_private.create_document_node(
               $1, d.id, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10,
               $11::app_public.reference_kind[], $12::uuid[]
             ) as id, d.id as "documentId"
             from (select coalesce($2::uuid, uuidv7()) as id) d`,
      values: [
        tree,
        input.documentId ?? null,
        input.parentId ?? null,
        input.slug,
        input.name,
        input.orderIndex ?? null,
        seed.state,
        JSON.stringify(seed.content),
        JSON.stringify(seed.metadata),
        seed.hash,
        seed.refs.kinds,
        seed.refs.ids,
      ],
    })
    return rows[0]!
  }

/** Creates pages, templates and symbols with a serialized first draft, built from a type or a template and the given properties. */
export const DocumentCreatePlugin = extendSchema((build) => {
  const resource = (name: string) => {
    const found = build.input.pgRegistry.pgResources[name]
    if (!found) throw new Error(`pgResource missing for ${name}`)
    return found
  }

  const createPlan = (tree: Exclude<TreeKind, 'asset'>) => {
    const { executor } = resource(`${tree}_tree`)
    return (
      _$root: Step,
      fieldArgs: TypedFieldArgs<{
        input: CreatePageInput | CreateTemplateInput | CreateSymbolInput
      }>,
    ) =>
      sideEffectWithPgClientTransaction(
        executor,
        fieldArgs.getRaw('input'),
        createIn(tree),
      )
  }

  const payloadOf = (tree: Exclude<TreeKind, 'asset'>) => ({
    plans: {
      result: ($payload: Step<{ id: string }>) =>
        resource(`${tree}_tree`).get({ id: access($payload, 'id') }),
    },
  })

  return {
    typeDefs,
    objects: {
      CreatePagePayload: payloadOf('document'),
      CreateTemplatePayload: payloadOf('template'),
      CreateSymbolPayload: payloadOf('symbol'),
      Mutation: {
        plans: {
          createPage: createPlan('document'),
          createTemplate: createPlan('template'),
          createSymbol: createPlan('symbol'),
        },
      },
    },
  }
})
