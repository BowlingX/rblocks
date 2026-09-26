import type { DocumentHistoryRow } from '../use-document-history.js'

export const historyEntry = (
  overrides: Partial<DocumentHistoryRow>,
): DocumentHistoryRow => ({
  __typename: 'DocumentPublishHistory',
  rowId: crypto.randomUUID(),
  variantId: null,
  publishId: crypto.randomUUID(),
  action: 'publish',
  publishedBy: 'jane@example.com',
  publishedByUser: {
    __typename: 'UserProfile',
    name: 'Jane Doe',
    image: null,
    kind: 'user',
  },
  createdByUser: {
    __typename: 'UserProfile',
    name: 'Sam Editor',
    image: null,
    kind: 'user',
  },
  createdAt: new Date('2026-06-10T09:00:00Z').toISOString(),
  ...overrides,
})

export const historyVariant = (
  rowId: string,
  displayName: string,
  orderIndex: string,
) => ({ rowId, displayName, orderIndex })
