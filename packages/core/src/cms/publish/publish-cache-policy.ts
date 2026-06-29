import type { TypePolicy } from '@apollo/client/cache'

import type { PublishStatus } from '#gql/graphql.js'

const STATUS_RANK: Record<PublishStatus, number> = {
  draft: 0,
  pending: 1,
  applying: 2,
  applied: 3,
  failed: 3,
  cancelled: 3,
}

function statusRank(status: unknown): number {
  return typeof status === 'string' && status in STATUS_RANK
    ? STATUS_RANK[status as PublishStatus]
    : 0
}

export const publishTypePolicy: TypePolicy = {
  keyFields: ['rowId'],
  fields: {
    status: {
      merge(existing: PublishStatus | undefined, incoming: PublishStatus) {
        return statusRank(incoming) >= statusRank(existing)
          ? incoming
          : existing
      },
    },
    errorReason: {
      merge(existing: string | null | undefined, incoming: string | null) {
        return incoming ?? existing ?? null
      },
    },
    appliedAt: {
      merge(existing: string | null | undefined, incoming: string | null) {
        return incoming ?? existing ?? null
      },
    },
  },
}
