import type { IntlShape } from 'react-intl'

import type { PublishOp } from '#cms/publish'
import type { TreeKind } from '#gql/graphql.js'

import { type CollectionRegistry, collectionLabel } from '#schema/collection.js'

import { messages } from './publish-op-format.lang.js'

const OPERATION_MESSAGES = {
  add: messages.opAdd,
  move: messages.opMove,
  rename_slug: messages.opRenameSlug,
  update_metadata: messages.opUpdateMetadata,
  delete: messages.opDelete,
  publish_content: messages.opPublishContent,
  unpublish: messages.opUnpublish,
} satisfies Record<
  PublishOp['operation'],
  (typeof messages)[keyof typeof messages]
>

export type TreeDeleteOp = Extract<
  PublishOp,
  { __typename?: 'PublishOperationDelete' }
> & { tree: TreeKind }

/** Pending deletions of tree nodes, which the publish dialog can restore. */
export function isTreeDeleteOp(op: PublishOp): op is TreeDeleteOp {
  return op.__typename === 'PublishOperationDelete' && op.tree !== 'collection'
}

export function opLabel(op: PublishOp, intl: IntlShape) {
  return intl.formatMessage(OPERATION_MESSAGES[op.operation])
}

function formatDate(s: string | null | undefined, intl: IntlShape) {
  return s ? intl.formatDate(s, { dateStyle: 'medium' }) : '…'
}

function formatScheduleHint(
  startAt: string | null | undefined,
  endAt: string | null | undefined,
  intl: IntlShape,
) {
  if (!startAt && !endAt) return null
  return `${formatDate(startAt, intl)} – ${formatDate(endAt, intl)}`
}

function nodeLabel(
  node: { name: string; slug?: string | null },
  intl: IntlShape,
) {
  return node.name.trim() || node.slug || intl.formatMessage(messages.untitled)
}

function sourceOf(op: PublishOp) {
  if (op.__typename === 'PublishOperationDelete') return op.deletedNode
  return 'documentSource' in op ? (op.documentSource ?? op.symbolSource) : null
}

/** The op's target; collection items name their collection by its label in the editor's language. */
export function sourceLabel(
  op: PublishOp,
  intl: IntlShape,
  collections?: CollectionRegistry,
) {
  if ('collectionName' in op && op.collectionName) {
    return `${collectionLabel(collections, op.collectionName)}: ${nodeLabel({ name: op.itemTitle ?? '' }, intl)}`
  }
  const source = sourceOf(op)
  return source
    ? nodeLabel(source, intl)
    : `${op.tree}: ${op.targetId.slice(0, 8)}…`
}

export function variantSuffix(op: PublishOp, intl: IntlShape) {
  const variant = 'variant' in op ? op.variant : null
  if (!variant) return null
  const hint = formatScheduleHint(variant.startAt, variant.endAt, intl)
  return hint
    ? `· ${variant.displayName} (${hint})`
    : `· ${variant.displayName}`
}

export function detailLabel(op: PublishOp, intl: IntlShape) {
  switch (op.__typename) {
    case 'PublishOperationRenameSlug':
      return op.newSlug ? `→ ${op.newSlug}` : null
    case 'PublishOperationAdd':
      return op.addedSlug ? `(${op.addedSlug})` : null
    case 'PublishOperationMove':
      return op.newParentId
        ? intl.formatMessage(messages.moved)
        : intl.formatMessage(messages.movedToRoot)
    default:
      return null
  }
}
