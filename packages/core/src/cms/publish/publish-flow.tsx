'use client'

import { type ReactNode } from 'react'

import { useQuery, useSubscription } from '@apollo/client/react'

import {
  DraftPublishQuery,
  LatestSubmittedPublishQuery,
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from './operations.js'

export function PublishFlow({
  children,
  enabled,
}: {
  children: ReactNode
  enabled: boolean
}) {
  const { refetch: refetchDraft, updateQuery: updateDraft } = useQuery(
    DraftPublishQuery,
    { fetchPolicy: 'cache-first', skip: !enabled },
  )
  const { updateQuery: updateLatest } = useQuery(LatestSubmittedPublishQuery, {
    fetchPolicy: 'cache-first',
    skip: !enabled,
  })

  useSubscription(PublishOperationChangedSubscription, {
    skip: !enabled,
    onData({ data }) {
      const change = data.data?.publishOperationChanged
      const op = change?.operation
      if (!op) return
      if (
        change.event === 'update' &&
        op.__typename === 'PublishOperationPublishContent'
      ) {
        return
      }
      if (op.publish?.status === 'draft') {
        updateDraft(() => ({ draftPublish: op.publish ?? null }))
      } else {
        void refetchDraft()
      }
    },
  })

  useSubscription(PublishChangedSubscription, {
    skip: !enabled,
    onData({ data }) {
      const p = data.data?.publishChanged?.publish
      if (!p?.submittedAt) return
      const { rowId, status, errorReason, submittedAt } = p
      updateLatest((prev) => {
        const cur = prev?.latestSubmittedPublish
        if (
          cur &&
          cur.rowId !== rowId &&
          cur.submittedAt != null &&
          submittedAt < cur.submittedAt
        ) {
          return
        }
        return {
          latestSubmittedPublish: {
            __typename: 'Publish',
            rowId,
            status,
            errorReason: errorReason ?? null,
            submittedAt,
          },
        }
      })
    },
  })

  return children
}
