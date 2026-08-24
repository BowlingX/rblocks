'use client'

import { type ReactNode, useRef } from 'react'

import { useQuery, useSubscription } from '@apollo/client/react'

import {
  DraftPublishQuery,
  LatestSubmittedPublishQuery,
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from './operations.js'
import { operationChangeAction } from './publish-operation-events.js'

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
      const action = operationChangeAction(data.data?.publishOperationChanged)
      if (action.kind === 'write') {
        updateDraft(() => ({ draftPublish: action.publish }))
      } else if (action.kind === 'refetch') {
        void refetchDraft()
      }
    },
  })

  const refetchedPendingRef = useRef<string | null>(null)
  useSubscription(PublishChangedSubscription, {
    skip: !enabled,
    onData({ data }) {
      const p = data.data?.publishChanged?.publish
      if (!p?.submittedAt) return
      // A full submit flips the draft to pending without op events; refetch once per publish.
      if (p.status === 'pending' && refetchedPendingRef.current !== p.rowId) {
        refetchedPendingRef.current = p.rowId
        void refetchDraft()
      }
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
