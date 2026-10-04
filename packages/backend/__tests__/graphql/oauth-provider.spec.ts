import {
  MACHINE_CLIENT_SCOPES,
  SCOPE_BY_PERMISSION,
} from '@rblocks/core/auth-actions'
import { decodeJwt } from 'jose'
import { describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { graphql } from '#gql/gql.js'

import {
  bearerHeaders,
  createTestOAuthClient,
  disableOAuthClient,
  fetchClientCredentialsToken,
  requestClientToken,
} from '../helpers/oauth.js'
import {
  createTestUser,
  getAuthPool,
  getTestApp,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  setUserRole,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

const MCP_RESOURCE = config.MCP_RESOURCES[0]!

const MCP_CHALLENGE_SCOPE =
  'content:read content:write asset:read asset:write user:manage audit:read offline_access'

const IsAuthenticatedQuery = graphql(`
  query IsAuthenticated {
    isAuthenticated
  }
`)

const CurrentUserIdQuery = graphql(`
  query CurrentUserId {
    currentUserId
  }
`)

const CurrentUserNameQuery = graphql(`
  query CurrentUserName {
    currentUserName
  }
`)

const MachineAddFolderMutation = graphql(`
  mutation MachineAddFolder($name: String!) {
    addTreeNode(input: { pName: $name, pNodeType: folder }) {
      result {
        rowId
      }
    }
  }
`)

describe('oauth client_credentials grant', () => {
  test('issues a JWT access token with configured iss/aud/scope', async () => {
    const client = await createTestOAuthClient({
      scopes: [...MACHINE_CLIENT_SCOPES],
    })
    const response = await fetchClientCredentialsToken(getTestApp(), client)

    expect(response.token_type.toLowerCase()).toBe('bearer')
    expect(response.expires_in).toBeGreaterThan(0)
    expect(response.access_token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/u)

    const claims = decodeJwt(response.access_token) as Record<string, unknown>
    expect(claims['iss']).toBe(config.AUTH_ISSUER)
    expect(claims['aud']).toBe(config.AUTH_AUDIENCE)
    // client_credentials JWTs identify the machine via `azp` (authorized party).
    expect(claims['azp']).toBe(client.clientId)
    expect(claims['scope']).toContain(SCOPE_BY_PERMISSION.publish_read)
  })

  test('disabled client is rejected at the token endpoint', async () => {
    const client = await createTestOAuthClient()
    await disableOAuthClient(client.clientId)

    const response = await requestClientToken(getTestApp(), client, {
      grant_type: 'client_credentials',
    })

    expect(response.ok).toBe(false)
    expect(response.status).toBeGreaterThanOrEqual(400)
  })

  test('refuses credentials in the body, since machine clients use client_secret_basic', async () => {
    const client = await createTestOAuthClient()

    const response = await getTestApp().request('/api/auth/oauth2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: client.clientId,
        client_secret: client.clientSecret,
      }),
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: 'invalid_client' })
  })

  test('narrows the scope an MCP client copies from the resource challenge to the grant', async () => {
    const scopes = [
      SCOPE_BY_PERMISSION.content_read,
      SCOPE_BY_PERMISSION.asset_read,
      SCOPE_BY_PERMISSION.content_write,
    ]
    const client = await createTestOAuthClient({
      scopes,
    })

    const response = await fetchClientCredentialsToken(getTestApp(), client, {
      resource: MCP_RESOURCE,
      scope: MCP_CHALLENGE_SCOPE,
    })

    expect(response.scope).toBe(scopes.join(' '))

    const claims = decodeJwt(response.access_token)
    expect(claims.aud).toBe(MCP_RESOURCE)
    expect(claims['scope']).toBe(response.scope)
  })
})

describe('bearer-token authenticated GraphQL', () => {
  test('valid bearer token authenticates the request', async () => {
    const client = await createTestOAuthClient()
    const token = await fetchClientCredentialsToken(getTestApp(), client)

    const result = await runAuthenticatedGraphQLQuery(
      IsAuthenticatedQuery,
      bearerHeaders(token.access_token),
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.isAuthenticated).toBe(true)
  })

  test('bearer token sets jwt.claims.user_id to the client id', async () => {
    const client = await createTestOAuthClient()
    const token = await fetchClientCredentialsToken(getTestApp(), client)

    const result = await runAuthenticatedGraphQLQuery(
      CurrentUserIdQuery,
      bearerHeaders(token.access_token),
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.currentUserId).toBe(client.clientId)
  })

  test('bearer token names the machine client as the acting user', async () => {
    const client = await createTestOAuthClient()
    const token = await fetchClientCredentialsToken(getTestApp(), client)

    const result = await runAuthenticatedGraphQLQuery(
      CurrentUserNameQuery,
      bearerHeaders(token.access_token),
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.currentUserName).toBe(client.clientId)
  })

  test('a machine client granted content:write writes as its service identity', async () => {
    const client = await createTestOAuthClient({
      scopes: [
        SCOPE_BY_PERMISSION.content_read,
        SCOPE_BY_PERMISSION.content_write,
      ],
    })
    const token = await fetchClientCredentialsToken(getTestApp(), client)

    const result = await runAuthenticatedGraphQLQuery(
      MachineAddFolderMutation,
      bearerHeaders(token.access_token),
      { name: uniqueId('machine-folder') },
    )

    expect(result.errors).toBeUndefined()
    const { rows } = await getAuthPool().query<{ created_by: string }>(
      `select created_by from app_public.document_tree where id = $1`,
      [result.data?.addTreeNode?.result?.rowId],
    )
    expect(rows[0]?.created_by).toBe(client.clientId)
  })

  test('invalid bearer token fails closed with UNAUTHENTICATED (no silent anon fallthrough)', async () => {
    const result = await runAuthenticatedGraphQLQuery(IsAuthenticatedQuery, {
      Authorization: 'Bearer not-a-real-jwt',
    })

    expect(Array.isArray(result.errors)).toBe(true)
    const error = (result.errors as { extensions?: { code?: string } }[])[0]
    expect(error?.extensions?.code).toBe('UNAUTHENTICATED')
    expect(result.data?.isAuthenticated).not.toBe(true)
  })

  test('service role can hydrate a publish (variant + document + trees)', async () => {
    const publisher = await createTestUser('svc-hydrate-pub@test.com')
    await setUserRole(publisher.id, 'publisher')
    const pubLogin = await loginTestUser(publisher.id)

    // Seed a published page so the draft has a publish_content op pointing
    // at a real variant whose document has a document_tree row.
    const docId = crypto.randomUUID()
    const PubCreateDocMutation = graphql(`
      mutation SvcHydrateCreateDoc($rowId: UUID!, $data: Base64EncodedBinary!) {
        createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
          result {
            documentId
          }
        }
      }
    `)
    await runAuthenticatedGraphQLQuery(PubCreateDocMutation, pubLogin.headers, {
      rowId: docId,
      data: Buffer.from('svc-hydrate-seed').toString('base64'),
    })
    const PubAddPage = graphql(`
      mutation SvcHydrateAddPage($slug: String!, $documentId: UUID!) {
        addTreeNode(
          input: { pSlug: $slug, pDocumentId: $documentId, pNodeType: document }
        ) {
          result {
            rowId
          }
        }
      }
    `)
    await runAuthenticatedGraphQLQuery(PubAddPage, pubLogin.headers, {
      slug: `svc-hydrate-${Date.now().toString(36)}`,
      documentId: docId,
    })
    const QueueContent = graphql(`
      mutation SvcHydrateQueue($documentId: UUID!) {
        queuePublishContent(input: { pDocumentId: $documentId }) {
          result {
            rowId
          }
        }
      }
    `)
    await runAuthenticatedGraphQLQuery(QueueContent, pubLogin.headers, {
      documentId: docId,
    })
    const CurrentDraft = graphql(`
      mutation SvcHydrateDraft {
        currentDraftPublish(input: {}) {
          result {
            rowId
          }
        }
      }
    `)
    const draftRes = await runAuthenticatedGraphQLQuery(
      CurrentDraft,
      pubLogin.headers,
    )
    const publishId = draftRes.data!.currentDraftPublish!.result!.rowId

    // Fake an applied publish so the service identity (content_read_published)
    // can traverse via RLS: the variant must be 'published', and the draft tree
    // node must have a published_tree mirror (document_tree RLS only exposes
    // published nodes to content_read_published).
    await getDbPool().query(
      `update app_public.document_variant set status = 'published', published_at = now()
       where id = app_private.baseline_variant_id($1)`,
      [docId],
    )
    await getDbPool().query(
      `insert into app_public.published_tree
         (id, document_id, path, slug, slug_path, order_index, sort_path, name, type, node_type)
       select id, document_id, path, slug, slug_path, order_index, sort_path, name, type, node_type
       from app_public.document_tree where document_id = $1`,
      [docId],
    )

    // Fetch the publish + its content op's variant + document + trees through a
    // client_credentials bearer token (content_read_published + publish_read).
    // Mirrors the selection set used by HydratedPublishFragment.
    const client = await createTestOAuthClient()
    const token = await fetchClientCredentialsToken(getTestApp(), client)

    const HydratePublishLike = graphql(`
      query SvcHydratePublish($publishId: UUID!) {
        publish(rowId: $publishId) {
          rowId
          publishOperations {
            nodes {
              __typename
              tree
              ... on PublishOperationPublishContent {
                variant {
                  rowId
                  document {
                    rowId
                    documentTrees {
                      nodes {
                        slugPath
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `)

    const result = await runAuthenticatedGraphQLQuery(
      HydratePublishLike,
      bearerHeaders(token.access_token),
      { publishId },
    )

    expect(result.errors).toBeUndefined()
    const ops = result.data?.publish?.publishOperations?.nodes ?? []
    const contentOp = ops.find(
      (
        o,
      ): o is Extract<
        (typeof ops)[number],
        { __typename: 'PublishOperationPublishContent' }
      > => o?.__typename === 'PublishOperationPublishContent',
    )
    expect(contentOp).toBeDefined()
    expect(contentOp!.tree).toBe('document')
    expect(contentOp!.variant?.rowId).toBeDefined()
    expect(contentOp!.variant?.document?.rowId).toBe(docId)
    // The service reads only published-mirrored draft-tree nodes (document_tree
    // RLS gates content_read_published on a published_tree mirror existing).
    const slugs = (contentOp!.variant?.document?.documentTrees?.nodes ?? [])
      .map((n) => n?.slugPath)
      .filter(Boolean)
    expect(slugs.length).toBeGreaterThan(0)
  })

  test('service role can resolve previousSlugPath / deletedNode without permission errors', async () => {
    const publisher = await createTestUser('svc-hydrate-delrename@test.com')
    await setUserRole(publisher.id, 'publisher')
    const pubLogin = await loginTestUser(publisher.id)

    const PubCreateDocMutation = graphql(`
      mutation SvcHydrateDelCreateDoc(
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
    const PubAddPage = graphql(`
      mutation SvcHydrateDelAddPage($slug: String!, $documentId: UUID!) {
        addTreeNode(
          input: { pSlug: $slug, pDocumentId: $documentId, pNodeType: document }
        ) {
          result {
            __typename
          }
        }
      }
    `)
    const CurrentDraft = graphql(`
      mutation SvcHydrateDelDraft {
        currentDraftPublish(input: {}) {
          result {
            rowId
          }
        }
      }
    `)

    const docId = crypto.randomUUID()
    await runAuthenticatedGraphQLQuery(PubCreateDocMutation, pubLogin.headers, {
      rowId: docId,
      data: Buffer.from('svc-hydrate-del-seed').toString('base64'),
    })
    await runAuthenticatedGraphQLQuery(PubAddPage, pubLogin.headers, {
      slug: `svc-del-${Date.now().toString(36)}`,
      documentId: docId,
    })
    const draftRes = await runAuthenticatedGraphQLQuery(
      CurrentDraft,
      pubLogin.headers,
    )
    const publishId = draftRes.data!.currentDraftPublish!.result!.rowId

    const client = await createTestOAuthClient()
    const token = await fetchClientCredentialsToken(getTestApp(), client)

    // Guards against the "permission denied for schema app_private" regression
    // — the previous_slug_path / deleted_node helpers call into app_private
    // and the service role lacks USAGE there, so they must run SECURITY DEFINER.
    const ServiceProbe = graphql(`
      query SvcHydrateDeleteOps($publishId: UUID!) {
        publish(rowId: $publishId) {
          rowId
          publishOperations {
            nodes {
              __typename
              ... on PublishOperationDelete {
                previousSlugPath
                deletedNode {
                  slugPath
                }
              }
              ... on PublishOperationMove {
                previousSlugPath
              }
              ... on PublishOperationRenameSlug {
                previousSlugPath
              }
              ... on PublishOperationUpdateMetadata {
                previousSlugPath
              }
            }
          }
        }
      }
    `)

    const result = await runAuthenticatedGraphQLQuery(
      ServiceProbe,
      bearerHeaders(token.access_token),
      { publishId },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?.publish?.rowId).toBe(publishId)
  })
})
