import { createPageDocument } from '@rblocks/core/cms'
import { defineComponent, field } from '@rblocks/core/schema'
import { runOnce } from 'graphile-worker'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import { graphql } from '#gql/gql.js'
import { publishDocument } from '#worker/tasks/publish-document.js'

import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  sanitize,
  setUserRole,
  setup,
} from '../helpers/utils.js'

setup()

const heroSchema = defineComponent({
  type: 'Hero',
  props: field.object({
    title: field.string(),
    subtitle: field.string().optional(),
  }),
})

const textSchema = defineComponent({
  type: 'Text',
  props: field.object({
    body: field.richtext(),
  }),
})

const cardSchema = defineComponent({
  type: 'Card',
  props: field.object({
    heading: field.string(),
    description: field.richtext({ singleBlock: { tag: 'paragraph' } }),
    imageUrl: field.string().optional(),
  }),
})

const containerSchema = defineComponent({
  type: 'Container',
  props: field.object({
    layout: field.enum({ options: ['row', 'column'] }),
  }),
  slots: { content: { label: 'Content' } },
})

const testRegistry = {
  Hero: heroSchema,
  Text: textSchema,
  Card: cardSchema,
  Container: containerSchema,
}

function createTestDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })

  doc.addNode('root', 'Hero', {
    title: 'Welcome to Our Site',
    subtitle: 'Build something amazing',
  })

  const containerId = doc.addNode('root', 'Container', { layout: 'row' })
  const slotId = `${containerId}:content`

  doc.addNode(slotId, 'Card', {
    heading: 'Feature One',
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'First feature description' }],
        },
      ],
    },
    imageUrl: 'https://example.com/img1.jpg',
  })

  doc.addNode(slotId, 'Card', {
    heading: 'Feature Two',
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Second feature description' }],
        },
      ],
    },
  })

  doc.addNode('root', 'Text', {
    body: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Contact us for ' },
            {
              type: 'text',
              marks: [{ type: 'bold' }],
              text: 'more information.',
            },
          ],
        },
      ],
    },
  })

  return Y.encodeStateAsUpdate(ydoc)
}

const ResolvePublishedPageQuery = graphql(`
  query ResolvePublishedPage($slugPath: String!) {
    resolvePublishedPage(slugPath: $slugPath) {
      rowId
      slug
      slugPath
      resolvedDocument
    }
  }
`)

const ResolvePageQuery = graphql(`
  query ResolvePage($slugPath: String!) {
    resolvePage(slugPath: $slugPath) {
      rowId
      slug
      slugPath
      resolvedDocument
    }
  }
`)

describe('resolve document e2e', () => {
  let publisherHeaders: Headers
  let userHeaders: Headers
  let docId: string
  let pageNodeId: string

  beforeAll(async () => {
    const publisher = await createTestUser(
      'resolve-pub@test.com',
      'password',
      'Publisher',
    )
    await setUserRole(publisher.id, 'publisher')
    const pLogin = await loginTestUser(publisher.id)
    publisherHeaders = pLogin.headers

    const user = await createTestUser(
      'resolve-user@test.com',
      'password',
      'User',
    )
    const uLogin = await loginTestUser(user.id)
    userHeaders = uLogin.headers

    const binary = createTestDocument()

    const createDoc = await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation ResolveCreateDoc($data: Base64EncodedBinary!) {
          createDocument(input: { document: { data: $data } }) {
            document {
              rowId
            }
          }
        }
      `),
      publisherHeaders,
      { data: Buffer.from(binary).toString('base64') },
    )
    docId = (
      createDoc.data as {
        createDocument: { document: { rowId: string } }
      }
    ).createDocument.document.rowId

    const addPage = await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation ResolveAddPage($slug: String!, $documentId: UUID) {
          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {
            result {
              rowId
            }
          }
        }
      `),
      publisherHeaders,
      { slug: 'e2e-resolve', documentId: docId },
    )
    pageNodeId = (
      addPage.data as {
        addTreeNode: { result: { rowId: string } }
      }
    ).addTreeNode.result.rowId

    await runAuthenticatedGraphQLQuery(
      graphql(`
        mutation ResolvePublish($documentId: UUID!) {
          publishDocument(input: { pDocumentId: $documentId }) {
            result {
              status
            }
          }
        }
      `),
      publisherHeaders,
      { documentId: docId },
    )

    const pool = getDbPool()
    await runOnce({
      pgPool: pool,
      taskList: { publishDocument },
      noHandleSignals: true,
    })
  })

  afterAll(async () => {
    const pool = getDbPool()
    await pool.query(`delete from app_public.document_tree where id = $1`, [
      pageNodeId,
    ])
    await pool.query(`delete from app_public.document where id = $1`, [docId])
  })

  test('resolvePublishedPage returns fully resolved document', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      ResolvePublishedPageQuery,
      publisherHeaders,
      { slugPath: 'e2e-resolve' },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.resolvePublishedPage?.slug).toBe('e2e-resolve')
    expect(
      sanitize(result.data?.resolvePublishedPage?.resolvedDocument),
    ).toMatchSnapshot()
  })

  test('resolvePublishedPage works for anonymous users', async () => {
    const result = await runAnonymousGraphQLQuery(ResolvePublishedPageQuery, {
      slugPath: 'e2e-resolve',
    })

    expect(result.errors).toBeUndefined()
    expect(result.data?.resolvePublishedPage?.resolvedDocument).toBeDefined()
  })

  test('resolvePublishedPage handles leading slash', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      ResolvePublishedPageQuery,
      publisherHeaders,
      { slugPath: '/e2e-resolve' },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.resolvePublishedPage?.slug).toBe('e2e-resolve')
    expect(result.data?.resolvePublishedPage?.resolvedDocument).toBeDefined()
  })

  test('resolvePage returns document for authenticated users', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      ResolvePageQuery,
      userHeaders,
      { slugPath: 'e2e-resolve' },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.resolvePage?.slug).toBe('e2e-resolve')
    expect(result.data?.resolvePage?.resolvedDocument).toBeDefined()
  })

  test('anonymous can only see published documents via RLS', async () => {
    const result = await runAnonymousGraphQLQuery(
      graphql(`
        query AnonymousDocQuery {
          documents {
            nodes {
              rowId
              status
            }
          }
        }
      `),
    )

    expect(result.errors).toBeUndefined()
    const nodes = (result.data?.documents?.nodes ?? []) as Array<{
      status: string
    }>
    for (const node of nodes) {
      expect(node.status).toBe('published')
    }
  })
})
