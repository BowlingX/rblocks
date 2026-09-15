import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setup,
  setUserRole,
} from '../helpers/utils.js'

setup()

const CreateDocumentMutation = graphql(`
  mutation CreateDoc($rowId: UUID!, $data: Base64EncodedBinary!) {
    createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
      result {
        documentId
        rowId
        displayName
      }
    }
  }
`)

const PublishDocumentMutation = graphql(`
  mutation PublishDoc($documentId: UUID!) {
    publishDocument(input: { pDocumentId: $documentId }) {
      result {
        rowId
      }
    }
  }
`)

async function readDefaultVariant(documentId: string) {
  await using client = await openOwnerClient()
  const { rows } = await client.client.query(
    `select status, published_data, published_at, start_at
     from app_public.document_variant
     where id = app_private.baseline_variant_id($1)`,
    [documentId],
  )
  return rows[0]
}

async function primeVariantCache(documentId: string) {
  await using client = await openOwnerClient()
  await client.client.query(
    `update app_public.document_variant
     set current_content = '{"root":[]}'::jsonb,
         current_metadata = '{}'::jsonb,
         content_hash = 'h-test'
     where id = app_private.baseline_variant_id($1)`,
    [documentId],
  )
}

describe('publishing GraphQL', () => {
  let publisherHeaders: Headers
  let userHeaders: Headers

  beforeAll(async () => {
    const publisher = await createTestUser(
      'gql-publisher@test.com',
      'password',
      'Publisher',
    )
    await setUserRole(publisher.id, 'publisher')
    const pLogin = await loginTestUser(publisher.id)
    publisherHeaders = pLogin.headers

    const user = await createTestUser(
      'gql-user@test.com',
      'password',
      'Regular User',
    )
    const uLogin = await loginTestUser(user.id)
    userHeaders = uLogin.headers
  })

  test('publisher can publish a document', async () => {
    const documentId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(
      CreateDocumentMutation,
      publisherHeaders,
      {
        rowId: documentId,
        data: btoa('publish-test'),
      },
    )
    await primeVariantCache(documentId)

    const result = await runAuthenticatedGraphQLQuery(
      PublishDocumentMutation,
      publisherHeaders,
      { documentId },
    )

    expect(result.errors).toBeUndefined()
    const variant = await readDefaultVariant(documentId)
    expect(variant.status).toBe('published')
  })

  test('regular user cannot publish', async () => {
    const documentId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(CreateDocumentMutation, userHeaders, {
      rowId: documentId,
      data: btoa('user-doc'),
    })

    const result = await runAuthenticatedGraphQLQuery(
      PublishDocumentMutation,
      userHeaders,
      { documentId },
    )

    expect(result.errors).toBeDefined()
  })
})
