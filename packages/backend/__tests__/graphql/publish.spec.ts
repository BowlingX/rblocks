import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  createTestUser,
  loginTestUser,
  runAnonymousGraphQLQuery,
  runAuthenticatedGraphQLQuery,
  setUserRole,
  setup,
} from '../helpers/utils.js'

setup()

const CurrentDraftPublishMutation = graphql(`
  mutation CurrentDraftPublish {
    currentDraftPublish(input: {}) {
      result {
        rowId
        status
        createdBy
      }
    }
  }
`)

const QueuePublishContentMutation = graphql(`
  mutation QueuePublishContent($documentId: UUID!) {
    queuePublishContent(input: { pDocumentId: $documentId }) {
      result {
        rowId
        operation
        targetId
        status
      }
    }
  }
`)

const SubmitPublishMutation = graphql(`
  mutation SubmitPublish($publishId: UUID!, $opIds: [UUID!], $comment: String) {
    submitPublish(
      input: { pPublishId: $publishId, pOpIds: $opIds, pComment: $comment }
    ) {
      result {
        rowId
        status
        comment
        submittedAt
        publishOperations {
          nodes {
            rowId
            status
          }
        }
      }
    }
  }
`)

const CreateDocumentMutation = graphql(`
  mutation PublishGqlCreateDocument(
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

const AddTreeNodeMutation = graphql(`
  mutation PublishGqlAddTreeNode($slug: String!, $documentId: UUID!) {
    addTreeNode(
      input: { pSlug: $slug, pDocumentId: $documentId, pNodeType: document }
    ) {
      result {
        rowId
      }
    }
  }
`)

const FetchPublishWithOps = graphql(`
  query FetchPublishWithOps($rowId: UUID!) {
    publish(rowId: $rowId) {
      rowId
      status
      comment
      publishOperations {
        nodes {
          rowId
          operation
          targetId
          status
        }
      }
    }
  }
`)

async function createDoc(headers: Headers): Promise<string> {
  const docId = crypto.randomUUID()
  await runAuthenticatedGraphQLQuery(CreateDocumentMutation, headers, {
    rowId: docId,
    data: Buffer.from('seed').toString('base64'),
  })
  return docId
}

async function addPage(
  headers: Headers,
  slug: string,
  documentId: string,
): Promise<string> {
  const r = await runAuthenticatedGraphQLQuery(AddTreeNodeMutation, headers, {
    slug,
    documentId,
  })
  return r.data!.addTreeNode!.result!.rowId
}

async function queryAsOwner<T extends Record<string, unknown>>(
  sql: string,
  values: unknown[],
): Promise<T[]> {
  await using handle = await openOwnerClient()
  const { rows } = await handle.client.query<T>(sql, values)
  return rows
}

async function seedDraftWithContent(
  headers: Headers,
  slugPrefix: string,
): Promise<{ docId: string; publishId: string }> {
  const docId = await createDoc(headers)
  await addPage(headers, `${slugPrefix}-${Date.now().toString(36)}`, docId)
  await runAuthenticatedGraphQLQuery(QueuePublishContentMutation, headers, {
    documentId: docId,
  })
  const draft = await runAuthenticatedGraphQLQuery(
    CurrentDraftPublishMutation,
    headers,
  )
  return { docId, publishId: draft.data!.currentDraftPublish!.result!.rowId }
}

describe('publish GraphQL', () => {
  let publisherHeaders: Headers
  let regularHeaders: Headers

  beforeAll(async () => {
    const pub = await createTestUser('publish-gql-pub@test.com')
    await setUserRole(pub.id, 'publisher')
    publisherHeaders = (await loginTestUser(pub.id)).headers

    const reg = await createTestUser('publish-gql-reg@test.com')
    regularHeaders = (await loginTestUser(reg.id)).headers
  })

  afterAll(async () => {
    await using handle = await openOwnerClient()
    const { client } = handle
    await client.query(
      `delete from app_public.publish where created_by in (
         select id from app_auth."user" where email like 'publish-gql-%'
       )`,
    )
    await client.query(
      `delete from app_public.document_tree where document_id in (
         select document_id from app_public.document_variant
         where data = $1
       )`,
      [Buffer.from('seed')],
    )
    await client.query(
      `delete from app_public.document where id in (
         select document_id from app_public.document_variant
         where data = $1
       )`,
      [Buffer.from('seed')],
    )
    await client.query(
      `delete from app_auth."user" where email like 'publish-gql-%'`,
    )
  })

  test('currentDraftPublish creates a draft for the caller', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CurrentDraftPublishMutation,
      publisherHeaders,
    )
    expect(result.errors).toBeUndefined()
    const draft = result.data?.currentDraftPublish?.result
    expect(draft?.status).toBe('draft')
    expect(draft?.createdBy).toBeDefined()
  })

  test('currentDraftPublish is idempotent (returns the same draft on second call)', async () => {
    const first = await runAuthenticatedGraphQLQuery(
      CurrentDraftPublishMutation,
      publisherHeaders,
    )
    const second = await runAuthenticatedGraphQLQuery(
      CurrentDraftPublishMutation,
      publisherHeaders,
    )
    expect(first.data?.currentDraftPublish?.result?.rowId).toBe(
      second.data?.currentDraftPublish?.result?.rowId,
    )
  })

  test('queuePublishContent adds a publish_content op to the caller draft', async () => {
    const docId = await createDoc(publisherHeaders)
    const queued = await runAuthenticatedGraphQLQuery(
      QueuePublishContentMutation,
      publisherHeaders,
      { documentId: docId },
    )
    expect(queued.errors).toBeUndefined()
    const op = queued.data?.queuePublishContent?.result
    expect(op?.operation).toBe('publish_content')
    const variantId = await queryAsOwner<{ id: string }>(
      `select app_private.baseline_variant_id($1) as id`,
      [docId],
    )
    expect(op?.targetId).toBe(variantId[0]!.id)
    expect(op?.status).toBe('pending')
  })

  test('submitPublish moves draft → pending and enqueues an applyPublish job', async () => {
    const docId = await createDoc(publisherHeaders)
    await addPage(publisherHeaders, `submit-${Date.now().toString(36)}`, docId)
    const draft = await runAuthenticatedGraphQLQuery(
      CurrentDraftPublishMutation,
      publisherHeaders,
    )
    const publishId = draft.data!.currentDraftPublish!.result!.rowId

    const submitted = await runAuthenticatedGraphQLQuery(
      SubmitPublishMutation,
      publisherHeaders,
      { publishId, comment: 'first publish' },
    )
    expect(submitted.errors).toBeUndefined()
    expect(submitted.data?.submitPublish?.result?.status).toBe('pending')
    expect(submitted.data?.submitPublish?.result?.comment).toBe('first publish')
    expect(submitted.data?.submitPublish?.result?.submittedAt).toBeDefined()

    const jobs = await queryAsOwner<{ queue_name: string }>(
      `select * from graphile_worker.jobs
       where task_identifier = 'applyPublish'
         and key = 'apply-publish:' || $1`,
      [publishId],
    )
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.queue_name).toBe('publish')
  })

  test('submitPublish with a subset of op ids splits the draft', async () => {
    const docA = await createDoc(publisherHeaders)
    await addPage(publisherHeaders, `split-a-${Date.now().toString(36)}`, docA)
    const docB = await createDoc(publisherHeaders)
    await addPage(publisherHeaders, `split-b-${Date.now().toString(36)}`, docB)

    const draftRes = await runAuthenticatedGraphQLQuery(
      CurrentDraftPublishMutation,
      publisherHeaders,
    )
    const draftId = draftRes.data!.currentDraftPublish!.result!.rowId

    const before = await runAuthenticatedGraphQLQuery(
      FetchPublishWithOps,
      publisherHeaders,
      { rowId: draftId },
    )
    const pendingBefore = (
      before.data?.publish?.publishOperations?.nodes ?? []
    ).filter((o) => o?.status === 'pending')
    expect(pendingBefore.length).toBeGreaterThanOrEqual(2)

    const selectedId = pendingBefore[0]!.rowId
    const submitted = await runAuthenticatedGraphQLQuery(
      SubmitPublishMutation,
      publisherHeaders,
      { publishId: draftId, opIds: [selectedId], comment: 'partial' },
    )
    expect(submitted.errors).toBeUndefined()
    const result = submitted.data!.submitPublish!.result!
    // Selected op moved into a brand-new pending publish.
    expect(result.status).toBe('pending')
    expect(result.rowId).not.toBe(draftId)
    const movedIds = (result.publishOperations?.nodes ?? []).map(
      (o) => o?.rowId,
    )
    expect(movedIds).toEqual([selectedId])

    // The draft survives with the rest still pending.
    const after = await runAuthenticatedGraphQLQuery(
      FetchPublishWithOps,
      publisherHeaders,
      { rowId: draftId },
    )
    expect(after.data?.publish?.status).toBe('draft')
    const pendingAfter = (
      after.data?.publish?.publishOperations?.nodes ?? []
    ).filter((o) => o?.status === 'pending')
    expect(pendingAfter.map((o) => o?.rowId)).not.toContain(selectedId)
    expect(pendingAfter.length).toBe(pendingBefore.length - 1)

    // Clean up the leftover draft so later tests start fresh.
    await runAuthenticatedGraphQLQuery(
      SubmitPublishMutation,
      publisherHeaders,
      {
        publishId: draftId,
        opIds: null,
        comment: null,
      },
    )
  })

  test('regular user contributes to and reads the publish queue', async () => {
    const { publishId } = await seedDraftWithContent(regularHeaders, 'reg-read')

    const fetched = await runAuthenticatedGraphQLQuery(
      FetchPublishWithOps,
      regularHeaders,
      { rowId: publishId },
    )
    expect(fetched.errors).toBeUndefined()
    const publish = fetched.data!.publish!
    expect(publish.status).toBe('draft')
    expect(publish.publishOperations.nodes.length).toBeGreaterThan(0)
  })

  test('regular user cannot submit', async () => {
    const draft = await runAuthenticatedGraphQLQuery(
      CurrentDraftPublishMutation,
      regularHeaders,
    )
    const publishId = draft.data!.currentDraftPublish!.result!.rowId

    const submitted = await runAuthenticatedGraphQLQuery(
      SubmitPublishMutation,
      regularHeaders,
      { publishId, comment: null },
    )
    expect(Array.isArray(submitted.errors)).toBe(true)
  })

  test('anonymous cannot start a draft / submit', async () => {
    const r1 = await runAnonymousGraphQLQuery(CurrentDraftPublishMutation)
    expect(Array.isArray(r1.errors)).toBe(true)
  })

  test('FetchPublishWithOps returns the publish + its ops', async () => {
    const { docId, publishId } = await seedDraftWithContent(
      publisherHeaders,
      'fetch',
    )

    const fetched = await runAuthenticatedGraphQLQuery(
      FetchPublishWithOps,
      publisherHeaders,
      { rowId: publishId },
    )
    expect(fetched.errors).toBeUndefined()
    const ops = fetched.data?.publish?.publishOperations?.nodes ?? []
    const variantId = await queryAsOwner<{ id: string }>(
      `select app_private.baseline_variant_id($1) as id`,
      [docId],
    )
    const contentOp = ops.find(
      (o) =>
        o?.operation === 'publish_content' && o.targetId === variantId[0]!.id,
    )
    expect(contentOp?.status).toBe('pending')
  })

  test('documentSource resolves to the wrapping tree row for every op kind', async () => {
    const { docId, publishId } = await seedDraftWithContent(
      publisherHeaders,
      'srctest',
    )

    const FetchOpsWithSource = graphql(`
      query FetchOpsWithSource($rowId: UUID!) {
        publish(rowId: $rowId) {
          publishOperations {
            nodes {
              __typename
              operation
              targetId
              ... on PublishOperationAdd {
                documentSource {
                  __typename
                  rowId
                  ... on PageNode {
                    name
                    slug
                  }
                  ... on DocumentFolder {
                    name
                    slug
                  }
                }
              }
              ... on PublishOperationPublishContent {
                documentSource {
                  __typename
                  rowId
                  ... on PageNode {
                    name
                    slug
                  }
                  ... on DocumentFolder {
                    name
                    slug
                  }
                }
              }
            }
          }
        }
      }
    `)

    const fetched = await runAuthenticatedGraphQLQuery(
      FetchOpsWithSource,
      publisherHeaders,
      { rowId: publishId },
    )
    expect(fetched.errors).toBeUndefined()
    const ops = fetched.data?.publish?.publishOperations?.nodes ?? []

    // publish_content op targets a document_variant — SQL function must hop
    // via document_variant.document_id + document_tree.document_id to surface
    // the wrapping PageNode.
    const variantRowsForOp = await queryAsOwner<{ id: string }>(
      `select app_private.baseline_variant_id($1) as id`,
      [docId],
    )
    const variantIdForOp = variantRowsForOp[0]!.id
    const contentOp = ops.find(
      (
        o,
      ): o is Extract<
        typeof o,
        { __typename: 'PublishOperationPublishContent' }
      > =>
        o?.__typename === 'PublishOperationPublishContent' &&
        o.targetId === variantIdForOp,
    )
    expect(contentOp?.documentSource?.__typename).toBe('PageNode')
    const contentSourceRowId =
      contentOp?.documentSource?.__typename === 'PageNode'
        ? contentOp.documentSource.rowId
        : null
    expect(contentSourceRowId).not.toBeNull()

    // The matching tree-add op (same wrapping PageNode) is looked up by
    // id = target_id. Both ops therefore point at the same row.
    const matchingAdd = ops.find(
      (o) =>
        o?.__typename === 'PublishOperationAdd' &&
        o.documentSource?.__typename === 'PageNode' &&
        o.documentSource.rowId === contentSourceRowId,
    )
    expect(matchingAdd).toBeDefined()
  })
})
