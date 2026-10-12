import type { DocumentStatus } from '#gql/graphql.js'

import { messages } from './collection-grid.lang.js'

export const ITEM_STATUS_LABELS = {
  draft: messages.statusDraft,
  published: messages.statusLive,
  changed: messages.statusChanged,
} satisfies Record<DocumentStatus, unknown>
