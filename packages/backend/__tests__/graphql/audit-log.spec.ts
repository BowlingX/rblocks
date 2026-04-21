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
        ... on AuditPageDetail {
          rowId
          action
          entityType
          entityId
          userId
          slug
          slugPath
          oldSlug
          oldParentId
        }
        ... on AuditSymbolDetail {
          rowId
          action
          entityType
          entityId
          userId
          slug
          nodeType
          documentId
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
        ... on AuditDocumentDetail {
          rowId
          action
          entityType
          entityId
          userId
          documentId
          status
          publishAction
        }
      }
    }
  }
`)

const AddTreeNodeMutation = graphql(`
  mutation AuditAddTreeNode($slug: String!) {
    addTreeNode(input: { pSlug: $slug }) {
      result {
        rowId
      }
    }
  }
`)

const MoveTreeNodeMutation = graphql(`
  mutation AuditMoveTreeNode($nodeId: UUID!, $newParentId: UUID) {
    moveTreeNode(input: { pNodeId: $nodeId, pNewParentId: $newParentId }) {
      result {
        rowId
      }
    }
  }
`)

const DeleteTreeNodeMutation = graphql(`
  mutation AuditDeleteTreeNode($nodeId: UUID!) {
    deleteTreeNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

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

  test('admin can fetch audit logs with polymorphic types', async () => {
    await runAuthenticatedGraphQLQuery(AddTreeNodeMutation, adminHeaders, {
      slug: 'audit-test-page',
    })

    const result = await runAuthenticatedGraphQLQuery(
      FetchAuditLogsQuery,
      adminHeaders,
    )

    expect(result.errors).toBeUndefined()
    const nodes = result.data?.auditLogs?.nodes
    expect(nodes).toBeDefined()
    expect(nodes!.length).toBeGreaterThan(0)

    const pageEntry = nodes!.find(
      (n) => n && 'slug' in n && n.slug === 'audit-test-page',
    )
    expect(pageEntry).toBeDefined()
    expect(pageEntry!.action).toBe('PAGE_CREATED')
    expect(pageEntry!.entityType).toBe('page')
  })

  test('audit log captures PAGE_MOVED with old values', async () => {
    const a = await runAuthenticatedGraphQLQuery(
      AddTreeNodeMutation,
      adminHeaders,
      { slug: 'audit-parent-a' },
    )
    const b = await runAuthenticatedGraphQLQuery(
      AddTreeNodeMutation,
      adminHeaders,
      { slug: 'audit-parent-b' },
    )
    const child = await runAuthenticatedGraphQLQuery(
      AddTreeNodeMutation,
      adminHeaders,
      { slug: 'audit-child' },
    )

    const childId = child.data!.addTreeNode!.result!.rowId

    await runAuthenticatedGraphQLQuery(MoveTreeNodeMutation, adminHeaders, {
      nodeId: childId,
      newParentId: a.data!.addTreeNode!.result!.rowId,
    })

    await runAuthenticatedGraphQLQuery(MoveTreeNodeMutation, adminHeaders, {
      nodeId: childId,
      newParentId: b.data!.addTreeNode!.result!.rowId,
    })

    const result = await runAuthenticatedGraphQLQuery(
      FetchAuditLogsQuery,
      adminHeaders,
    )

    const moveEntries = result.data!.auditLogs!.nodes.filter(
      (n) => n && n.entityId === childId && n.action === 'PAGE_MOVED',
    )
    expect(moveEntries.length).toBeGreaterThanOrEqual(1)

    const lastMove = moveEntries[0]!
    expect('oldParentId' in lastMove).toBe(true)
  })

  test('audit log captures PAGE_DELETED', async () => {
    const node = await runAuthenticatedGraphQLQuery(
      AddTreeNodeMutation,
      adminHeaders,
      { slug: 'audit-to-delete' },
    )
    const nodeId = node.data!.addTreeNode!.result!.rowId

    await runAuthenticatedGraphQLQuery(DeleteTreeNodeMutation, adminHeaders, {
      nodeId,
    })

    const result = await runAuthenticatedGraphQLQuery(
      FetchAuditLogsQuery,
      adminHeaders,
    )

    const deleteEntry = result.data!.auditLogs!.nodes.find(
      (n) => n && n.entityId === nodeId && n.action === 'PAGE_DELETED',
    )
    expect(deleteEntry).toBeDefined()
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
