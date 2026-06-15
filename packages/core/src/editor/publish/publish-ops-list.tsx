'use client'

import { FileEdit } from 'lucide-react'
import { FormattedMessage, type IntlShape, useIntl } from 'react-intl'

import type { PublishOp } from '#cms/publish'

import { messages } from './publish-ops-list.lang.js'
import styles from './publish-ops-list.module.css'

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

interface PublishOpsListProps {
  ops: PublishOp[]
  loading: boolean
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

function sourceLabel(op: PublishOp, intl: IntlShape): string {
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

function variantSuffix(op: PublishOp): string | null {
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

function detailLabel(op: PublishOp, intl: IntlShape): string | null {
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

export function PublishOpsList({ ops, loading }: PublishOpsListProps) {
  const intl = useIntl()
  if (loading && ops.length === 0)
    return (
      <p className={styles['empty']}>
        <FormattedMessage defaultMessage="Loading…" />
      </p>
    )
  if (ops.length === 0) {
    return (
      <p className={styles['empty']}>
        <FormattedMessage defaultMessage="Nothing pending. Edits you make will appear here." />
      </p>
    )
  }
  return (
    <ul className={styles['list']}>
      {ops.map((op) => {
        const detail = detailLabel(op, intl)
        const variant = variantSuffix(op)
        return (
          <li className={styles['row']} key={op.rowId}>
            <FileEdit size={14} aria-hidden />
            <span className={styles['label']}>
              {intl.formatMessage(OPERATION_MESSAGES[op.operation])}
            </span>
            <span className={styles['target']}>
              {sourceLabel(op, intl)}
              {variant ? ` ${variant}` : ''}
              {detail ? ` ${detail}` : ''}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
