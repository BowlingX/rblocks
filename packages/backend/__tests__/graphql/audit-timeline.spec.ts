import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setUserRole,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const AuditEventsQuery = graphql(`
  query AuditTimeline($kind: AuditTargetKind, $first: Int, $after: Cursor) {
    auditEvents(pTargetKind: $kind, first: $first, after: $after) {
      nodes {
        __typename
        rowId
        occurredAt
        targetKind
        action
        auditAction
        targetId
        name
        auditId
        summary
        actor {
          rowId
          name
        }
        ... on AuditPageEvent {
          documentId
          nodeType
          pageNode {
            rowId
          }
          publishOperation {
            rowId
            operation
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
    auditEventsCount(pTargetKind: $kind)
  }
`)

const CreateDocumentMutation = graphql(`
  mutation AuditTimelineCreateDocument(
    $rowId: UUID!
    $data: Base64EncodedBinary!
  ) {
    createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
      result {
        documentId
      }
    }
  }
`)

const PublishDocumentMutation = graphql(`
  mutation AuditTimelinePublishDocument($documentId: UUID!) {
    publishDocument(input: { pDocumentId: $documentId }) {
      result {
        rowId
      }
    }
  }
`)

let adminHeaders: Headers
let userHeaders: Headers

beforeAll(async () => {
  const admin = await createTestUser(`${uniqueId('audit-admin')}@example.com`)
  await setUserRole(admin.id, 'admin')
  adminHeaders = (await loginTestUser(admin.id)).headers
  const user = await createTestUser(`${uniqueId('audit-user')}@example.com`)
  userHeaders = (await loginTestUser(user.id)).headers
})

describe('auditEvents', () => {
  test('rejects users without audit_read', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      AuditEventsQuery,
      userHeaders,
      { first: 5 },
    )
    const [error] = (result.errors ?? []) as {
      extensions?: { code?: string }
    }[]
    expect(error?.extensions?.code).toBe('FORBIDDEN')
  })

  test('lists publish-derived events with actor and operation, newest first, paged', async () => {
    const pool = getDbPool()
    const { rows } = await pool.query<{ id: string }>(`select uuidv7() as id`)
    const documentId = rows[0]!.id
    await runAuthenticatedGraphQLQuery(CreateDocumentMutation, adminHeaders, {
      rowId: documentId,
      data: Buffer.from('audit').toString('base64'),
    })
    await pool.query(
      `update app_public.document_variant
       set current_content = '{"root": []}'::jsonb, current_metadata = '{"name": "Timeline"}'::jsonb, content_hash = 'h'
       where id = app_private.baseline_variant_id($1)`,
      [documentId],
    )
    await runAuthenticatedGraphQLQuery(PublishDocumentMutation, adminHeaders, {
      documentId,
    })

    const firstPage = await runAuthenticatedGraphQLQuery(
      AuditEventsQuery,
      adminHeaders,
      { first: 1 },
    )
    expect(firstPage.errors).toBeUndefined()
    const connection = firstPage.data!.auditEvents!
    expect(firstPage.data!.auditEventsCount).toBeGreaterThanOrEqual(2)
    expect(connection.pageInfo.hasNextPage).toBe(true)
    expect(connection.nodes[0]).toMatchObject({
      targetKind: 'publish',
      action: 'publish_applied',
    })

    const pages = await runAuthenticatedGraphQLQuery(
      AuditEventsQuery,
      adminHeaders,
      { kind: 'page', first: 10 },
    )
    const published = pages.data!.auditEvents!.nodes.find(
      (node) =>
        node?.__typename === 'AuditPageEvent' && node.documentId === documentId,
    )
    expect(published).toMatchObject({
      action: 'published',
      auditAction: null,
      documentId,
      auditId: connection.nodes[0]!.auditId,
      actor: { name: expect.any(String) },
      publishOperation: { operation: 'publish_content' },
    })
  })
})
