import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setup,
  setUserRole,
} from '../helpers/utils.js'

setup()

const CreateDocumentMutation = graphql(`
  mutation CreateDoc($data: Base64EncodedBinary!) {
    createDocument(input: { document: { data: $data } }) {
      document {
        rowId
        status
      }
    }
  }
`)

const PublishDocumentMutation = graphql(`
  mutation PublishDoc($documentId: UUID!) {
    publishDocument(input: { pDocumentId: $documentId }) {
      result {
        rowId
        status
        publishedBy
      }
    }
  }
`)

const UnpublishDocumentMutation = graphql(`
  mutation UnpublishDoc($documentId: UUID!) {
    unpublishDocument(input: { pDocumentId: $documentId }) {
      result {
        rowId
        status
        publishedData
        publishedAt
      }
    }
  }
`)

const ScheduleDocumentMutation = graphql(`
  mutation ScheduleDoc($documentId: UUID!, $scheduledAt: Datetime!) {
    scheduleDocument(
      input: { pDocumentId: $documentId, pScheduledAt: $scheduledAt }
    ) {
      result {
        rowId
        scheduledAt
      }
    }
  }
`)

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
    const doc = await runAuthenticatedGraphQLQuery(
      CreateDocumentMutation,
      publisherHeaders,
      { data: btoa('publish-test') },
    )
    const docId = doc.data?.createDocument?.document?.rowId

    const result = await runAuthenticatedGraphQLQuery(
      PublishDocumentMutation,
      publisherHeaders,
      { documentId: docId! },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.publishDocument?.result?.status).toBe('pending')
  })

  test('regular user cannot publish', async () => {
    const doc = await runAuthenticatedGraphQLQuery(
      CreateDocumentMutation,
      userHeaders,
      { data: btoa('user-doc') },
    )
    const docId = doc.data?.createDocument?.document?.rowId

    const result = await runAuthenticatedGraphQLQuery(
      PublishDocumentMutation,
      userHeaders,
      { documentId: docId! },
    )

    expect(result.errors).toBeDefined()
  })

  test('unpublish clears published state', async () => {
    const doc = await runAuthenticatedGraphQLQuery(
      CreateDocumentMutation,
      publisherHeaders,
      { data: btoa('unpublish-test') },
    )
    const docId = doc.data!.createDocument!.document!.rowId

    await runAuthenticatedGraphQLQuery(
      PublishDocumentMutation,
      publisherHeaders,
      { documentId: docId },
    )

    const result = await runAuthenticatedGraphQLQuery(
      UnpublishDocumentMutation,
      publisherHeaders,
      { documentId: docId },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.unpublishDocument?.result?.status).toBe('draft')
    expect(result.data?.unpublishDocument?.result?.publishedData).toBeNull()
  })

  test('schedule sets scheduled_at', async () => {
    const doc = await runAuthenticatedGraphQLQuery(
      CreateDocumentMutation,
      publisherHeaders,
      { data: btoa('schedule-test') },
    )
    const docId = doc.data!.createDocument!.document!.rowId

    const future = new Date(Date.now() + 3600000).toISOString()
    const result = await runAuthenticatedGraphQLQuery(
      ScheduleDocumentMutation,
      publisherHeaders,
      { documentId: docId, scheduledAt: future },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.scheduleDocument?.result?.scheduledAt).toBeDefined()
  })
})
