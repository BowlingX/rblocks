import type { IntlShape, TypedMessageDescriptor } from 'react-intl'

import type {
  AuditEventAction,
  AuditEventRowFragment,
  AuditTargetKind,
} from '#gql/graphql.js'
import type { BadgeProps } from '#ui/badge'

import {
  type WorkspaceKind,
  workspaceBasePath,
} from '#app/routes/editor/workspace-path.js'
import { type CollectionRegistry, collectionLabel } from '#schema/collection.js'

import { messages } from './audit.lang.js'

export const kindMessages: Record<AuditTargetKind, TypedMessageDescriptor> = {
  page: messages.kindPage,
  symbol: messages.kindSymbol,
  collection_item: messages.kindCollectionItem,
  variant: messages.kindVariant,
  template: messages.kindTemplate,
  asset: messages.kindAsset,
  publish: messages.kindPublish,
  user: messages.kindUser,
  oauth_client: messages.kindOauthClient,
  identity_provider: messages.kindIdentityProvider,
  auth_settings: messages.kindAuthSettings,
}

export const actionMessages: Record<AuditEventAction, TypedMessageDescriptor> =
  {
    created: messages.actionCreated,
    updated: messages.actionUpdated,
    moved: messages.actionMoved,
    renamed: messages.actionRenamed,
    deleted: messages.actionDeleted,
    uploaded: messages.actionUploaded,
    published: messages.actionPublished,
    unpublished: messages.actionUnpublished,
    publish_applied: messages.actionPublishApplied,
    publish_failed: messages.actionPublishFailed,
    invited: messages.actionInvited,
    invite_resent: messages.actionInviteResent,
    invite_revoked: messages.actionInviteRevoked,
    role_changed: messages.actionRoleChanged,
    banned: messages.actionBanned,
    unbanned: messages.actionUnbanned,
    sessions_revoked: messages.actionSessionsRevoked,
    secret_rotated: messages.actionSecretRotated,
    consent_granted: messages.actionConsentGranted,
    consent_revoked: messages.actionConsentRevoked,
    restored: messages.actionRestored,
    purged: messages.actionPurged,
    replaced: messages.actionReplaced,
  }

const ACTION_VARIANTS: Partial<
  Record<AuditEventAction, BadgeProps['variant']>
> = {
  created: 'success',
  uploaded: 'success',
  published: 'success',
  publish_applied: 'success',
  unpublished: 'warning',
  invite_revoked: 'warning',
  consent_revoked: 'warning',
  restored: 'success',
  deleted: 'destructive',
  purged: 'destructive',
  publish_failed: 'destructive',
  banned: 'destructive',
}

export function actionVariant(action: AuditEventAction) {
  return ACTION_VARIANTS[action] ?? 'neutral'
}

const WORKSPACE_KINDS: Partial<Record<AuditTargetKind, WorkspaceKind>> = {
  page: 'document',
  symbol: 'symbol',
  template: 'template',
}

/** The tree node fields of page, symbol, template and asset events. Null for other kinds. */
export function treeNodeOf(event: AuditEventRowFragment) {
  return 'nodeId' in event ? event : null
}

/** Tree edits queued in the draft publish and not applied yet, or cancelled before it. */
export function isDraftEvent(event: AuditEventRowFragment) {
  return (event.summary as { draft?: unknown } | null)?.draft === true
}

/** Second line under the target name: a node's slug path, an item's collection by its label, or the affected user's email. */
export function targetDetailOf(
  event: AuditEventRowFragment,
  collections?: CollectionRegistry,
) {
  const node = treeNodeOf(event)
  if (node) return node.slugPath ?? null
  const { email = null, collection } = (event.summary ?? {}) as {
    email?: string
    collection?: string
  }
  return collection ? collectionLabel(collections, collection) : email
}

function publishIdOf(event: AuditEventRowFragment) {
  return 'publishId' in event ? (event.publishId ?? null) : null
}

function documentIdOf(event: AuditEventRowFragment) {
  return 'documentId' in event ? (event.documentId ?? null) : null
}

function variantIdOf(event: AuditEventRowFragment) {
  return 'variantId' in event ? (event.variantId ?? null) : null
}

export function withVariantName(
  name: string,
  variant: string | null | undefined,
  intl: IntlShape,
) {
  return variant
    ? intl.formatMessage(messages.nameWithVariant, { name, variant })
    : name
}

/** The target name, suffixed with the variant for content events. */
export function targetLabelOf(
  event: AuditEventRowFragment,
  name: string,
  intl: IntlShape,
) {
  const summary = event.summary as { variantName?: string } | null
  return withVariantName(name, summary?.variantName, intl)
}

/** Hash link into the editor for events on a tree node that still exists. Null otherwise. */
export function targetHref(event: AuditEventRowFragment) {
  const kind = event.targetKind ? WORKSPACE_KINDS[event.targetKind] : undefined
  const nodeId = treeNodeOf(event)?.nodeId
  return kind && nodeId ? `#${workspaceBasePath(kind, nodeId)}` : null
}

/** The variant, document or collection item of an event, to focus its change in the publish detail. */
export function changeFocusOf(event: AuditEventRowFragment) {
  if (event.targetKind === 'collection_item') return event.targetId ?? null
  return variantIdOf(event) ?? documentIdOf(event)
}

/** Events of an applied publish open its changes. */
export function hasPublishDetail(event: AuditEventRowFragment) {
  return event.auditId != null && publishIdOf(event) != null
}

const TREE_ACTIONS: readonly AuditEventAction[] = [
  'created',
  'updated',
  'moved',
  'renamed',
  'deleted',
  'purged',
]

const ACTIONS_BY_KIND: Record<AuditTargetKind, readonly AuditEventAction[]> = {
  page: [...TREE_ACTIONS, 'published', 'unpublished'],
  symbol: [...TREE_ACTIONS, 'published', 'unpublished'],
  collection_item: [
    'created',
    'updated',
    'moved',
    'deleted',
    'restored',
    'purged',
    'published',
    'unpublished',
  ],
  variant: ['created', 'updated', 'deleted'],
  template: TREE_ACTIONS,
  asset: [...TREE_ACTIONS, 'uploaded', 'replaced', 'restored'],
  publish: ['publish_applied', 'publish_failed'],
  user: [
    'created',
    'invited',
    'invite_resent',
    'invite_revoked',
    'role_changed',
    'banned',
    'unbanned',
    'sessions_revoked',
    'deleted',
  ],
  oauth_client: [
    'created',
    'updated',
    'secret_rotated',
    'deleted',
    'consent_granted',
    'consent_revoked',
  ],
  identity_provider: ['created', 'updated', 'deleted'],
  auth_settings: ['updated'],
}

/** Actions that can occur on the given kind; every action when no kind is chosen. */
export function actionsForKind(kind: AuditTargetKind | null) {
  return kind
    ? ACTIONS_BY_KIND[kind]
    : (Object.keys(actionMessages) as AuditEventAction[])
}

function optionsOf<Key extends string>(
  keys: readonly Key[],
  record: Record<Key, TypedMessageDescriptor>,
  intl: IntlShape,
) {
  return keys.map((value) => {
    const message: TypedMessageDescriptor = record[value]
    return { value, label: intl.formatMessage(message) }
  })
}

export const kindOptions = (intl: IntlShape) =>
  optionsOf(Object.keys(kindMessages) as AuditTargetKind[], kindMessages, intl)

export const actionOptions = (intl: IntlShape, kind: AuditTargetKind | null) =>
  optionsOf(actionsForKind(kind), actionMessages, intl)
