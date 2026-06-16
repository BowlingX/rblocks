import type { IntlShape } from 'react-intl'

import type { PublishOp } from '#cms/publish'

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

export function opLabel(op: PublishOp, intl: IntlShape): string {
  return intl.formatMessage(OPERATION_MESSAGES[op.operation])
}

function formatDate(s: string | null | undefined): string {
  return s ? new Date(s).toLocaleDateString() : '…'
}

function formatScheduleHint(
  startAt: string | null | undefined,
  endAt: string | null | undefined,
): string | null {
  if (!startAt && !endAt) return null
  return `${formatDate(startAt)} – ${formatDate(endAt)}`
}

export function sourceLabel(op: PublishOp, intl: IntlShape): string {
  if (op.__typename === 'PublishOperationDelete' && op.deletedNode) {
    const node = op.deletedNode
    return node.name || node.slug || intl.formatMessage(messages.untitled)
  }
  const doc = 'documentSource' in op ? op.documentSource : null
  if (doc?.__typename === 'PageNode' || doc?.__typename === 'DocumentFolder') {
    return doc.name ?? doc.slug ?? intl.formatMessage(messages.untitled)
  }
  const sym = 'symbolSource' in op ? op.symbolSource : null
  if (sym) {
    return sym.name && sym.name.length > 0 ? sym.name : sym.slug
  }
  return `${op.tree}: ${op.targetId.slice(0, 8)}…`
}

export function variantSuffix(op: PublishOp): string | null {
  if (
    op.__typename !== 'PublishOperationPublishContent' &&
    op.__typename !== 'PublishOperationUnpublish'
  )
    return null
  const variant = op.variant
  if (!variant) return null

  const hasSchedule = Boolean(variant.startAt || variant.endAt)
  const hint = hasSchedule
    ? formatScheduleHint(variant.startAt, variant.endAt)
    : null
  return hint
    ? `· ${variant.displayName} (${hint})`
    : `· ${variant.displayName}`
}

export function detailLabel(op: PublishOp, intl: IntlShape): string | null {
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
