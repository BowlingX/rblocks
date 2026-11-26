import { isPlainObject } from 'es-toolkit'
import * as z from 'zod'

import type {
  AuditEventAction,
  AuditEventSummaryFragment,
  AuditTargetKind,
} from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { ListAuditLogQuery } from '#graphql/operations.js'
import { PAGE_INPUT, pageArgs, pageOf } from '#tools/paging.js'
import { jsonResult } from '#tools/result.js'

const TARGET_KINDS = {
  page: 'page',
  symbol: 'symbol',
  collection_item: 'collection_item',
  variant: 'variant',
  template: 'template',
  asset: 'asset',
  publish: 'publish',
  user: 'user',
  oauth_client: 'oauth_client',
  identity_provider: 'identity_provider',
  auth_settings: 'auth_settings',
} as const satisfies { [K in AuditTargetKind]: K }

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
  'restored',
  'purged',
  'replaced',
] as const satisfies readonly AuditEventAction[]

const DESCRIPTION = [
  'Read the audit timeline of this workspace, newest first: who changed',
  'which page, symbol, collection item, variant, template, asset, account,',
  'client or setting,',
  'and when. Filter by actor, target kind, action, target or document id and',
  'a time window; page with the returned cursor.',
].join(' ')

const InputSchema = z.strictObject({
  actorUserId: z
    .string()
    .optional()
    .describe('Only events by this user id or machine client id.'),
  targetKind: z.enum(TARGET_KINDS).optional(),
  action: z.enum(ACTIONS).optional(),
  targetId: z
    .string()
    .optional()
    .describe(
      'Only events on this node, variant, collection item, asset, publish, user or client.',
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
    .describe(
      'Only the publish and the page, symbol and collection item events it applied.',
    ),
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
  actor: z
    .object({
      userId: z.string(),
      name: z.string(),
      kind: z
        .enum(['user', 'machine'])
        .describe('`machine` for a machine client acting as itself.'),
    })
    .nullable(),
  via: z
    .object({ clientId: z.string(), name: z.string().nullable() })
    .nullable()
    .describe(
      'The client the actor acted through, such as a connector; `name` is null once the client is deleted. Null for first-party sessions and machine clients.',
    ),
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
    ...pageArgs(input),
  }
}

function actorOf(actor: AuditEventSummaryFragment['actor']) {
  if (!actor?.rowId) return null
  return { userId: actor.rowId, name: actor.name ?? '', kind: actor.kind }
}

function viaOf(event: AuditEventSummaryFragment) {
  if (!event.viaClientId) return null
  return { clientId: event.viaClientId, name: event.viaClient?.name ?? null }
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
    actor: actorOf(event.actor),
    via: viaOf(event),
    summary: isPlainObject(event.summary) ? event.summary : null,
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
      const { items, ...page } = pageOf(data.auditEvents, auditEvent)
      return jsonResult({
        events: items,
        ...page,
        totalCount: data.auditEventsCount ?? 0,
      })
    },
  )
}
