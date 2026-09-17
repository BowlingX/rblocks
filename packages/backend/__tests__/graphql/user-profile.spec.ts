import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  setUserRole,
  setup,
} from '../helpers/utils.js'

setup()

const CreateDocument = graphql(`
  mutation UserProfileCreateDocument(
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

const PublishDocument = graphql(`
  mutation UserProfilePublishDocument($documentId: UUID!) {
    publishDocument(input: { pDocumentId: $documentId }) {
      result {
        rowId
      }
    }
  }
`)

const DocumentHistory = graphql(`
  query UserProfileDocumentHistory($documentId: UUID!) {
    document(rowId: $documentId) {
      documentPublishHistories(orderBy: [CREATED_AT_DESC], first: 5) {
        nodes {
          action
          publishedBy
          publishedByUser {
            name
          }
          createdByUser {
            name
          }
        }
      }
    }
  }
`)

async function createReadyDocument(headers: Headers) {
  const documentId = crypto.randomUUID()
  await runAuthenticatedGraphQLQuery(CreateDocument, headers, {
    rowId: documentId,
    data: Buffer.from('user-profile-test').toString('base64'),
  })
  await getDbPool().query(
    `update app_public.document_variant
     set current_content = '{"root":[]}'::jsonb,
         current_metadata = '{"name":"Profile Test"}'::jsonb,
         content_hash = 'h-' || $1
     where id = app_private.baseline_variant_id($1)`,
    [documentId],
  )
  return documentId
}

describe('user profile resolution', () => {
  let adminId: string
  let adminHeaders: Headers

  beforeAll(async () => {
    const admin = await createTestUser(
      'profile-admin@test.com',
      'password',
      'Ada Lovelace',
    )
    adminId = admin.id
    await setUserRole(adminId, 'admin')
    const login = await loginTestUser(adminId)
    adminHeaders = login.headers
  })

  test('publishedByUser and createdByUser resolve profiles', async () => {
    const documentId = await createReadyDocument(adminHeaders)
    await runAuthenticatedGraphQLQuery(PublishDocument, adminHeaders, {
      documentId,
    })

    const result = await runAuthenticatedGraphQLQuery(
      DocumentHistory,
      adminHeaders,
      { documentId },
    )

    expect(result.errors).toBeUndefined()
    const nodes = result.data?.document?.documentPublishHistories?.nodes ?? []
    const publishRow = nodes.find((node) => node?.action === 'publish')
    expect(publishRow?.publishedBy).toBe(adminId)
    expect(publishRow?.publishedByUser?.name).toBe('Ada Lovelace')
    expect(publishRow?.createdByUser?.name).toBe('Ada Lovelace')
  })

  test('user_profile is not exposed as a root query field', async () => {
    const result = await runGraphQLQuery({
      query: `query { userProfiles { nodes { rowId } } }`,
      headers: adminHeaders,
    })
    expect(result.errors).toBeDefined()
    expect(JSON.stringify(result.errors)).toContain('userProfiles')
  })
})
