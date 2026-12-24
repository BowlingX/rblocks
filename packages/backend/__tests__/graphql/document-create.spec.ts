import { linkMarker } from '@rblocks/core/fields'
import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'

import type { CreatePageInput, CreateTemplateInput } from '#gql-types.js'

import { graphql } from '#gql/gql.js'
import { contentHash } from '#lib/content-hash.js'
import { serializeFromBinary } from '#lib/serialize.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  errorCode,
  fieldErrorsOf,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  serviceBearerHeaders,
  setup,
  signedInUser,
  uniqueId,
} from '../helpers/utils.js'

setup()

const CreatePageMutation = graphql(`
  mutation CreatePage($input: CreatePageInput!) {
    createPage(input: $input) {
      id
      documentId
      result {
        rowId
        slug
        name
        ... on PageNode {
          slugPath
          type
          documentId
        }
      }
    }
  }
`)

const CreateTemplateMutation = graphql(`
  mutation CreateTemplate($input: CreateTemplateInput!) {
    createTemplate(input: $input) {
      id
      documentId
      result {
        rowId
        slugPath
      }
    }
  }
`)

const CreateSymbolMutation = graphql(`
  mutation CreateSymbol($input: CreateSymbolInput!) {
    createSymbol(input: $input) {
      id
      documentId
      result {
        rowId
        slugPath
      }
    }
  }
`)

const SlugCheckQuery = graphql(`
  query CheckTreeSlug($slug: String!, $nodeId: UUID) {
    checkTreeSlug(pTree: document, pSlug: $slug, pNodeId: $nodeId) {
      slugPath
      problem
      holderId
      holderName
    }
  }
`)

type Placed<T> = Omit<T, 'name' | 'slug'> & { slug?: string }

async function editor(name: string) {
  const { headers } = await signedInUser(name)
  const placed = <T>(input: Placed<T>) => ({
    name: 'New',
    slug: uniqueId('new'),
    ...input,
  })
  return {
    page: (input: Placed<CreatePageInput>) =>
      runAuthenticatedGraphQLQuery(CreatePageMutation, headers, {
        input: placed(input),
      }),
    template: (input: Placed<CreateTemplateInput>) =>
      runAuthenticatedGraphQLQuery(CreateTemplateMutation, headers, {
        input: placed(input),
      }),
    symbol: (slug: string) =>
      runAuthenticatedGraphQLQuery(CreateSymbolMutation, headers, {
        input: { name: 'New', slug },
      }),
  }
}

interface Draft {
  data: Buffer
  current_content: unknown
  current_metadata: Record<string, unknown>
  content_hash: string
}

async function draftOf(documentId: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<Draft>(
    `select data, current_content, current_metadata, content_hash
     from app_public.document_variant where document_id = $1`,
    [documentId],
  )
  return rows[0]
}

async function queuedOps(nodeId: string, documentId: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{ operation: string }>(
    `select operation::text from app_public.publish_operation
     where target_id = any ($1) order by operation::text`,
    [[nodeId, documentId]],
  )
  return rows.map((row) => row.operation)
}

const landing = { type: 'landing', properties: { title: 'Base', note: 'n' } }

test('creates a blank page of a type with its properties, ready to publish', async () => {
  const { page } = await editor('create-page')
  const slug = uniqueId('about')

  const { data } = await page({
    slug,
    type: 'landing',
    properties: { title: 'About' },
  })

  const created = data!.createPage!
  expect(created.result).toEqual({
    rowId: created.id,
    slug,
    name: 'New',
    slugPath: slug,
    type: 'landing',
    documentId: created.documentId,
  })
  expect(await draftOf(created.documentId)).toMatchObject({
    current_content: { root: [] },
    current_metadata: { type: 'landing', fields: { title: 'About' } },
  })
  expect(await queuedOps(created.id, created.documentId)).toEqual([
    'add',
    'publish_content',
  ])
})

test('stores the draft the collaboration server would store', async () => {
  const { page } = await editor('create-page-hash')
  const { data } = await page({ ...landing })

  const draft = await draftOf(data!.createPage!.documentId)

  const { staticDoc, metadata } = serializeFromBinary(draft!.data)
  expect(draft!.content_hash).toBe(
    contentHash({ content: staticDoc, metadata }),
  )
})

test('puts the properties over those of the template and removes named ones they lack', async () => {
  const { page, template } = await editor('create-from-template')
  const { data: base } = await template({ ...landing })
  const templateId = base!.createTemplate!.documentId

  const merged = await page({ templateId, properties: { title: 'Mine' } })
  const cleared = await page({
    templateId,
    properties: { title: 'Mine' },
    fields: ['title', 'note'],
  })
  const copied = await page({ templateId })

  const fieldsOf = async ({ data }: typeof merged) =>
    (await draftOf(data!.createPage!.documentId))?.current_metadata
  expect(await fieldsOf(merged)).toEqual({
    type: 'landing',
    fields: { title: 'Mine', note: 'n' },
  })
  expect(await fieldsOf(cleared)).toEqual({
    type: 'landing',
    fields: { title: 'Mine' },
  })
  expect(await fieldsOf(copied)).toEqual({
    type: 'landing',
    fields: { title: 'Base', note: 'n' },
  })
  expect(copied.data?.createPage?.result).toMatchObject({ type: 'landing' })
})

test('takes the type of a template without a stored snapshot', async () => {
  const { page, template } = await editor('create-from-unsynced')
  const { data: base } = await template({ ...landing })
  const templateId = base!.createTemplate!.documentId
  await using owner = await openOwnerClient()
  await owner.client.query(
    `update app_public.document_variant
     set current_content = null, current_metadata = null, content_hash = null
     where document_id = $1`,
    [templateId],
  )

  const { data } = await page({ templateId })

  expect(data?.createPage?.result).toMatchObject({ type: 'landing' })
})

test('records what rich text and link properties reference', async () => {
  const { page } = await editor('create-refs')
  const target = await page({ type: 'landing' })
  const targetId = target.data!.createPage!.documentId

  const { data } = await page({
    type: 'landing',
    properties: {
      related: linkMarker(targetId, 'target'),
      body: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
        ],
      },
    },
  })

  const { documentId } = data!.createPage!
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query(
    `select kind, document_id from app_public.content_ref where variant_id = $1`,
    [documentId],
  )
  expect(rows).toEqual([{ kind: 'link', document_id: targetId }])
  const draft = await draftOf(documentId)
  expect(JSON.stringify(draft?.current_metadata)).toContain('"Hello"')
})

test('leaves no document behind when the slug is refused', async () => {
  const { page } = await editor('create-taken')
  const slug = uniqueId('taken')
  await page({ slug, type: 'landing' })
  const documentId = randomUUID()

  const taken = await page({ documentId, slug, type: 'landing' })
  const invalid = await page({ documentId, slug: 'Nope!', type: 'landing' })

  expect(errorCode(taken.errors)).toBe('SLUG_CONFLICT')
  expect(errorCode(invalid.errors)).toBe('INVALID_SLUG')
  expect(await draftOf(documentId)).toBeUndefined()
})

test('tells a taken slug with its holder before the page is created', async () => {
  const { headers } = await signedInUser('check-slug')
  const slug = uniqueId('checked')
  const check = async (nodeId?: string) => {
    const { data } = await runAuthenticatedGraphQLQuery(
      SlugCheckQuery,
      headers,
      { slug, nodeId },
    )
    return data?.checkTreeSlug
  }
  expect(await check()).toMatchObject({ slugPath: slug, problem: null })

  const { data } = await runAuthenticatedGraphQLQuery(
    CreatePageMutation,
    headers,
    { input: { name: 'First', slug, type: 'landing' } },
  )

  const holderId = data!.createPage!.id
  expect(await check()).toEqual({
    slugPath: slug,
    problem: 'SLUG_CONFLICT',
    holderId,
    holderName: 'First',
  })
  expect(await check(holderId)).toMatchObject({ problem: null })
  expect(await check(randomUUID())).toBeNull()
})

test('refuses a type beside a template, an unknown template and properties that are no object', async () => {
  const { page } = await editor('create-invalid')
  const templateId = randomUUID()

  const refused = [
    await page({ type: 'landing', templateId }),
    await page({ templateId }),
    await page({ type: 'landing', properties: ['a'] }),
  ]

  expect(refused.map(({ errors }) => errorCode(errors))).toEqual(
    Array.from({ length: 3 }, () => 'INVALID_INPUT'),
  )
  expect(fieldErrorsOf(refused[1]!.errors)).toEqual([
    { path: 'templateId', message: 'This template does not exist' },
  ])
})

test('creates an empty symbol whose content is queued for publishing', async () => {
  const { symbol } = await editor('create-symbol')
  const slug = uniqueId('footer')

  const { data } = await symbol(slug)

  const created = data!.createSymbol!
  expect(created.result).toEqual({ rowId: created.id, slugPath: slug })
  expect(await draftOf(created.documentId)).toMatchObject({
    current_content: { root: [] },
    current_metadata: {},
  })
  expect(await queuedOps(created.id, created.documentId)).toEqual([
    'add',
    'publish_content',
  ])
})

test('answers a token that writes but does not read with the ids alone', async () => {
  const writer = await serviceBearerHeaders(['content:write'])

  const { data } = await runAuthenticatedGraphQLQuery(
    CreatePageMutation,
    writer,
    { input: { name: 'New', slug: uniqueId('written'), ...landing } },
  )

  expect(data?.createPage).toEqual({
    id: expect.any(String),
    documentId: expect.any(String),
    result: null,
  })
})

test('refuses a token that only reads before it looks at the input', async () => {
  const reader = await serviceBearerHeaders(['content:read'])

  const { errors } = await runAuthenticatedGraphQLQuery(
    CreatePageMutation,
    reader,
    { input: { name: 'New', slug: 'new', properties: ['a'] } },
  )

  expect(errorCode(errors)).toBe('FORBIDDEN')
})

test('refuses a visitor', async () => {
  const { errors } = await runAnonymousGraphQLQuery(CreatePageMutation, {
    input: { name: 'New', slug: 'new', type: 'landing' },
  })
  expect(errorCode(errors)).toBe('UNAUTHENTICATED')
})
