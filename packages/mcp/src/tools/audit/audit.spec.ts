import { beforeEach, describe, expect, it } from 'vitest'

import { ListAuditLogQuery } from '#graphql/operations.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import type { ListAuditLogInput } from './list-audit-log.js'

import { registerListAuditLogTool } from './list-audit-log.js'

let client = recordingClient()

const PUBLISHED_PAGE = {
  __typename: 'AuditPageEvent' as const,
  rowId: 'op-1',
  occurredAt: '2026-09-01T10:00:00.000Z',
  targetKind: 'page' as const,
  action: 'published' as const,
  auditAction: null,
  targetId: 'node-1',
  name: 'About us',
  documentId: 'doc-1',
  nodeId: 'node-1',
  slugPath: 'about-us',
  nodeType: 'document',
  variantId: 'var-1',
  publishId: 'pub-1',
  auditId: 'audit-1',
  summary: { draftedAt: '2026-09-01T09:00:00.000Z' },
  actor: { rowId: 'u-grace', name: 'Grace Editor', kind: 'user' as const },
}

beforeEach(() => {
  client = recordingClient()
})

describe('list_audit_log', () => {
  const listAuditLog = (args: Partial<ListAuditLogInput>) =>
    callTool((server) => registerListAuditLogTool(server, client.gql), args)

  it('passes the filters through and flattens the page', async () => {
    client.respondWith(
      answer(ListAuditLogQuery, {
        auditEvents: {
          nodes: [PUBLISHED_PAGE, null],
          pageInfo: { hasNextPage: true, endCursor: 'c2' },
          totalCount: 3,
        },
      }),
    )
    const result = await listAuditLog({
      targetKind: 'page',
      actorUserId: 'u-grace',
      from: '2026-09-01T00:00:00Z',
      limit: 1,
    })
    expect(client.lastCall().variables).toEqual({
      actorUserId: 'u-grace',
      targetKind: 'page',
      action: null,
      targetId: null,
      documentId: null,
      publishId: null,
      from: '2026-09-01T00:00:00Z',
      to: null,
      first: 1,
      after: null,
    })
    expect(result.structuredContent).toEqual({
      events: [
        {
          eventId: 'op-1',
          occurredAt: '2026-09-01T10:00:00.000Z',
          targetKind: 'page',
          action: 'published',
          auditAction: null,
          targetId: 'node-1',
          name: 'About us',
          slugPath: 'about-us',
          nodeType: 'document',
          documentId: 'doc-1',
          nodeId: 'node-1',
          variantId: 'var-1',
          assetId: null,
          publishId: 'pub-1',
          targetUserId: null,
          targetClientId: null,
          targetProviderId: null,
          auditId: 'audit-1',
          actor: { userId: 'u-grace', name: 'Grace Editor', kind: 'user' },
          via: null,
          summary: { draftedAt: '2026-09-01T09:00:00.000Z' },
        },
      ],
      totalCount: 3,
      nextCursor: 'c2',
    })
  })

  it('names the client an actor went through, by id once the client is gone', async () => {
    client.respondWith(
      answer(ListAuditLogQuery, {
        auditEvents: {
          nodes: [
            {
              ...PUBLISHED_PAGE,
              viaClientId: 'claude',
              viaClient: { name: 'Claude' },
            },
            { ...PUBLISHED_PAGE, viaClientId: 'gone', viaClient: null },
          ],
          pageInfo: { hasNextPage: false, endCursor: 'c9' },
          totalCount: 2,
        },
      }),
    )
    const result = await listAuditLog({})
    expect(result.structuredContent).toMatchObject({
      events: [
        { via: { clientId: 'claude', name: 'Claude' } },
        { via: { clientId: 'gone', name: null } },
      ],
    })
  })

  it('has no cursor on the last page and tolerates a missing actor', async () => {
    client.respondWith(
      answer(ListAuditLogQuery, {
        auditEvents: {
          nodes: [{ ...PUBLISHED_PAGE, actor: null, summary: null }],
          pageInfo: { hasNextPage: false, endCursor: 'c9' },
          totalCount: 1,
        },
      }),
    )
    const result = await listAuditLog({})
    expect(result.structuredContent).toMatchObject({
      events: [{ actor: null, summary: null }],
      nextCursor: null,
    })
  })
})
