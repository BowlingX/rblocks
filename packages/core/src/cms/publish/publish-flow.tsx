'use client'

import { type ReactNode, useEffect } from 'react'

import { useQuery } from '@apollo/client/react'

import {
  DraftPublishQuery,
  PublishOperationChangedSubscription,
} from './operations.js'

export function PublishFlow({
  children,
  enabled,
}: {
  children: ReactNode
  enabled: boolean
}) {
  const { subscribeToMore } = useQuery(DraftPublishQuery, {
    fetchPolicy: 'cache-first',
    skip: !enabled,
  })

  useEffect(() => {
    if (!enabled) return
    return subscribeToMore({
      document: PublishOperationChangedSubscription,
      updateQuery: (_prev, options) => {
        const change = options.subscriptionData.data?.publishOperationChanged
        if (!change?.operation) return
        const op = change.operation
        if (
          change.event === 'update' &&
          op.__typename === 'PublishOperationPublishContent'
        ) {
          return
        }
        return {
          draftPublish: op.publish?.status === 'draft' ? op.publish : null,
        }
      },
    })
  }, [subscribeToMore, enabled])

  return children
}
