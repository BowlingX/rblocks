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
  const { refetch: refetchDraft, updateQuery } = useQuery(DraftPublishQuery, {
    fetchPolicy: 'cache-first',
    skip: !enabled,
  })
  const { refetch: refetchLatest } = useQuery(LatestSubmittedPublishQuery, {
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
        updateQuery(() => ({ draftPublish: op.publish ?? null }))
      } else {
        void refetchDraft()
      }
    },
  })

  useSubscription(PublishChangedSubscription, {
    skip: !enabled,
    onData() {
      void refetchLatest()
    },
  })

  return children
}
