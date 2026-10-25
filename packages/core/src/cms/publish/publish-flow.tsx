'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'

import { useApolloClient, useSubscription } from '@apollo/client/react'
import { noop } from 'es-toolkit'

import { useOnSocketReconnect } from '#cms/apollo/socket-reconnected.js'
import { createBurstScheduler } from '#utils/burst-scheduler.js'

import {
  DraftPublishQuery,
  LatestSubmittedPublishQuery,
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from './operations.js'
import {
  DRAFT_PUBLISH_VARS,
  refetchDraftPublish,
} from './use-draft-publish-ops.js'
import { evictPendingVariantOps } from './use-pending-variant-op.js'

/** Refetches the draft (and variant-op probes when `variantOps` is set) once per burst of publish events. */
function usePublishRefresh() {
  const client = useApolloClient()
  const [refresh] = useState(() => {
    let variantOps = false
    const scheduler = createBurstScheduler(
      () => {
        refetchDraftPublish(client).catch(noop)
        if (variantOps) evictPendingVariantOps(client.cache)
        variantOps = false
      },
      { quietMs: 150, maxWaitMs: 1000 },
    )
    return {
      schedule: (affectsVariantOps: boolean) => {
        variantOps ||= affectsVariantOps
        scheduler.schedule()
      },
      cancel: scheduler.cancel,
    }
  })

  useEffect(() => refresh.cancel, [refresh])

  return refresh.schedule
}

/** Keeps the draft and the latest submitted publish loaded and watched; their readers get the results through the cache, not this component. */
function useWatchPublishQueries(enabled: boolean) {
  const client = useApolloClient()
  useEffect(() => {
    if (!enabled) return
    const watches = [
      client.watchQuery({
        query: DraftPublishQuery,
        variables: DRAFT_PUBLISH_VARS,
        fetchPolicy: 'cache-first',
      }),
      client.watchQuery({
        query: LatestSubmittedPublishQuery,
        fetchPolicy: 'cache-first',
      }),
    ].map((query) => query.subscribe({ error: noop }))
    return () => {
      for (const watch of watches) watch.unsubscribe()
    }
  }, [client, enabled])
}

export function PublishFlow({
  children,
  enabled,
}: {
  children: ReactNode
  enabled: boolean
}) {
  const client = useApolloClient()
  useWatchPublishQueries(enabled)
  const refresh = usePublishRefresh()

  useSubscription(PublishOperationChangedSubscription, {
    skip: !enabled,
    ignoreResults: true,
    onData({ data }) {
      const change = data.data?.publishOperationChanged
      if (change) refresh(change.affectsVariantOps)
    },
  })
  useOnSocketReconnect(() => {
    if (!enabled) return
    refresh(true)
    client
      .query({
        query: LatestSubmittedPublishQuery,
        fetchPolicy: 'network-only',
      })
      .catch(noop)
  })

  const refetchedPendingRef = useRef<string | null>(null)
  useSubscription(PublishChangedSubscription, {
    skip: !enabled,
    ignoreResults: true,
    onData({ data }) {
      const p = data.data?.publishChanged?.publish
      if (!p?.submittedAt) return
      // A full submit flips the draft to pending without op events; refetch once per publish.
      if (p.status === 'pending' && refetchedPendingRef.current !== p.rowId) {
        refetchedPendingRef.current = p.rowId
        refresh(true)
      }
      const { rowId, status, errorReason, submittedAt } = p
      client.cache.updateQuery(
        { query: LatestSubmittedPublishQuery },
        (prev) => {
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
              __typename: 'Publish' as const,
              rowId,
              status,
              errorReason: errorReason ?? null,
              submittedAt,
            },
          }
        },
      )
    },
  })

  return children
}
