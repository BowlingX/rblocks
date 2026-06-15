import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setUserRole,
  setup,
} from '../helpers/utils.js'

setup()

const FetchAuditLogsQuery = graphql(`
  query FetchAuditLogs {
    auditLogs(orderBy: [CREATED_AT_DESC], first: 50) {
      nodes {
        ... on AuditPublishDetail {
          rowId
          action
          entityType
          entityId
          userId
          publishId
          contributors
          opCount
          appliedCount
          affectedDocs
          treeChangesDetail {
            add {
              targetId
              tree
            }
            renameSlug {
              targetId
              newSlug
            }
          }
          contentDiffsList {
            documentId
            before
            after
            beforeMetadata
            afterMetadata
          }
        }
        ... on AuditTemplateDetail {
          rowId
          action
          entityType
          entityId
          userId
          slug
          nodeType
        }
      }
    }
  }
`)

const CreateDocumentMutation = graphql(`
  mutation AuditCreateDocument($rowId: UUID!, $data: Base64EncodedBinary!) {
    createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
      result {
        documentId
      }
    }
  }
`)

const PublishDocumentMutation = graphql(`
  mutation AuditPublishDocument($documentId: UUID!) {
    publishDocument(input: { pDocumentId: $documentId }) {
      result {
        rowId
      }
    }
  }
`)

async function createReadyDocument(authHeaders: Headers) {
  const documentId = crypto.randomUUID()
  await runAuthenticatedGraphQLQuery(CreateDocumentMutation, authHeaders, {
    rowId: documentId,
    data: Buffer.from('audit-test').toString('base64'),
  })
  // Prime cache columns so publish_document succeeds
  const pool = getDbPool()
  await pool.query(
    `update app_public.document_variant
     set current_content = '{"root":[]}'::jsonb,
         current_metadata = '{"name":"Audit Test"}'::jsonb,
         content_hash = 'h-' || $1
     where id = app_private.baseline_variant_id($1)`,
    [documentId],
  )
  return documentId
}

describe('audit_log GraphQL', () => {
  let adminHeaders: Headers
  let userHeaders: Headers

  beforeAll(async () => {
    const admin = await createTestUser(
      'audit-admin@test.com',
      'password',
      'Admin',
    )
    await setUserRole(admin.id, 'admin')
    const aLogin = await loginTestUser(admin.id)
    adminHeaders = aLogin.headers

    const user = await createTestUser('audit-user@test.com', 'password', 'User')
    const uLogin = await loginTestUser(user.id)
    userHeaders = uLogin.headers
  })

  test('admin sees PUBLISH_APPLIED audit after publishing a document', async () => {
    const documentId = await createReadyDocument(adminHeaders)
    await runAuthenticatedGraphQLQuery(PublishDocumentMutation, adminHeaders, {
      documentId,
    })

    const result = await runAuthenticatedGraphQLQuery(
      FetchAuditLogsQuery,
      adminHeaders,
    )

    expect(result.errors).toBeUndefined()
    const nodes = result.data?.auditLogs?.nodes ?? []
    const publishEntry = nodes.find(
      (n) =>
        n &&
        'affectedDocs' in n &&
        n.action === 'PUBLISH_APPLIED' &&
        Array.isArray(n.affectedDocs) &&
        n.affectedDocs.includes(documentId),
    )
    expect(publishEntry).toBeDefined()
    expect((publishEntry as { entityType: string }).entityType).toBe('publish')
    expect((publishEntry as { appliedCount: number }).appliedCount).toBe(1)
    const diffs = (
      publishEntry as {
        contentDiffsList: Array<{
          documentId: string
          after: unknown
          afterMetadata: unknown
        }>
      }
    ).contentDiffsList
    expect(diffs[0]).toMatchObject({
      documentId,
      after: { root: [] },
      afterMetadata: { name: 'Audit Test' },
    })

    const treeChanges = (
      publishEntry as {
        treeChangesDetail: {
          add: unknown[]
          renameSlug: unknown[]
        } | null
      }
    ).treeChangesDetail
    // tree_changes column is NULL for publish_document (no tree ops). The
    // plugin's lambda returns the empty shape for null input.
    expect(treeChanges?.add ?? []).toEqual([])
    expect(treeChanges?.renameSlug ?? []).toEqual([])
  })

  test('regular user gets empty audit logs', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      FetchAuditLogsQuery,
      userHeaders,
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.auditLogs?.nodes).toHaveLength(0)
  })
})
