import type { DocumentStatus } from '#gql/graphql.js'

import type { CollectionRow } from './collection-row.js'

import { messages } from './collection-grid.lang.js'

export const ITEM_STATUS_LABELS = {
  draft: messages.statusDraft,
  published: messages.statusLive,
  changed: messages.statusChanged,
} satisfies Record<DocumentStatus, unknown>

export function badgeStatus({
  status,
  pendingOperation,
}: Pick<CollectionRow, 'status' | 'pendingOperation'>) {
  if (pendingOperation === 'unpublish') return 'unpublishing'
  if (status === 'draft' && pendingOperation === 'publish_content') {
    return 'publishing'
  }
  return status ?? 'draft'
}

/** A live item cannot be deleted permanently, also while it is in the trash. */
export const isLive = (row: Pick<CollectionRow, 'publishedAt'>) =>
  row.publishedAt != null

export function publishKind({ status, pendingOperation }: CollectionRow) {
  if (status === 'published') {
    return pendingOperation === 'unpublish' ? 'cancelUnpublish' : null
  }
  return pendingOperation === 'publish_content' ? null : 'publish'
}
