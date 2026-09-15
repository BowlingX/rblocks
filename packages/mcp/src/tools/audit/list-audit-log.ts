import { isPlainObject } from 'es-toolkit'
import { z } from 'zod'

import type {
  AuditEventAction,
  AuditEventSummaryFragment,
  AuditTargetKind,
  McpListAuditLogQuery,
} from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { ListAuditLogQuery } from '#graphql/operations.js'
import { PAGE_INPUT, nextCursorOf } from '#tools/paging.js'
import { jsonResult } from '#tools/result.js'

const TARGET_KINDS = [
  'page',
  'symbol',
  'variant',
  'template',
  'asset',
  'publish',
  'user',
  'oauth_client',
  'identity_provider',
  'auth_settings',
] as const satisfies readonly AuditTargetKind[]

const ACTIONS = [
  'created',
  'updated',
  'moved',
  'renamed',
  'deleted',
  'uploaded',
  'published',
  'unpublished',
  'publish_applied',
  'publish_failed',
  'invited',
  'invite_resent',
  'invite_revoked',
  'role_changed',
  'banned',
  'unbanned',
  'sessions_revoked',
  'secret_rotated',
  'consent_granted',
  'consent_revoked',
] as const satisfies readonly AuditEventAction[]

const DESCRIPTION = [
  'Read the audit timeline of this workspace, newest first: who changed',
  'which page, symbol, variant, template, asset, account, client or setting,',
  'and when. Filter by actor, target kind, action, target or document id and',
  'a time window; page with the returned cursor. Requires the audit:read',
  'scope.',
].join(' ')

const InputSchema = z.object({
  actorUserId: z
    .string()
    .optional()
    .describe('Only events performed by this user.'),
  targetKind: z.enum(TARGET_KINDS).optional(),
  action: z.enum(ACTIONS).optional(),
  targetId: z
    .string()
    .optional()
    .describe(
      'Only events on this node, variant, asset, publish, user or client.',
    ),
  documentId: z
    .string()
    .uuid()
    .optional()
    .describe('Only events on this page or symbol document.'),
  publishId: z
    .string()
    .uuid()
    .optional()
    .describe('Only the publish and the page and symbol events it applied.'),
  from: z.string().datetime({ offset: true }).optional(),
  to: z
    .string()
    .datetime({ offset: true })
    .optional()
    .describe('Exclusive upper bound.'),
  ...PAGE_INPUT,
})

export type ListAuditLogInput = z.infer<typeof InputSchema>

const NULLABLE_FIELDS = [
  'auditAction',
  'targetId',
  'name',
  'slugPath',
  'nodeType',
  'documentId',
  'nodeId',
  'variantId',
  'assetId',
  'publishId',
  'targetUserId',
  'targetClientId',
  'targetProviderId',
  'auditId',
] as const

type NullableField = (typeof NULLABLE_FIELDS)[number]

const AuditEventSchema = z.object({
  eventId: z.string(),
  occurredAt: z.string(),
  targetKind: z.enum(TARGET_KINDS).nullable(),
  action: z.enum(ACTIONS).nullable(),
  ...(Object.fromEntries(
    NULLABLE_FIELDS.map((field) => [field, z.string().nullable()]),
  ) as Record<NullableField, z.ZodNullable<z.ZodString>>),
  actor: z.object({ userId: z.string(), name: z.string() }).nullable(),
  summary: z.record(z.string(), z.unknown()).nullable(),
})

const OutputSchema = z.object({
  events: z.array(AuditEventSchema),
  totalCount: z.number().int(),
  nextCursor: z.string().nullable(),
})

const FILTERS = [
  'actorUserId',
  'targetKind',
  'action',
  'targetId',
  'documentId',
  'publishId',
  'from',
  'to',
] as const

type Filter = (typeof FILTERS)[number]

function listVariables(input: ListAuditLogInput) {
  return {
    ...(Object.fromEntries(
      FILTERS.map((filter) => [filter, input[filter] ?? null]),
    ) as { [K in Filter]: NonNullable<ListAuditLogInput[K]> | null }),
    first: input.limit,
    after: input.cursor ?? null,
  }
}

function auditEvent(event: AuditEventSummaryFragment) {
  const fields = event as Partial<Record<NullableField, string | null>>
  return {
    eventId: event.rowId,
    occurredAt: event.occurredAt ?? '',
    targetKind: event.targetKind ?? null,
    action: event.action ?? null,
    ...(Object.fromEntries(
      NULLABLE_FIELDS.map((field) => [field, fields[field] ?? null]),
    ) as Record<NullableField, string | null>),
    actor: event.actor?.rowId
      ? { userId: event.actor.rowId, name: event.actor.name ?? '' }
      : null,
    summary: isPlainObject(event.summary) ? event.summary : null,
  }
}

type EventsPage = McpListAuditLogQuery['auditEvents']

function pageOf(page: EventsPage) {
  const nodes = page?.nodes ?? []
  return {
    events: nodes.flatMap((node) => (node ? [auditEvent(node)] : [])),
    totalCount: page?.totalCount ?? 0,
    nextCursor: nextCursorOf(page?.pageInfo),
  }
}

export function registerListAuditLogTool(
  server: ToolServer,
  gql: GraphQLClient,
) {
  server.registerTool(
    'list_audit_log',
    {
      title: 'List audit log',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      const data = await gql(ListAuditLogQuery, listVariables(input))
      return jsonResult(pageOf(data.auditEvents))
    },
  )
}
