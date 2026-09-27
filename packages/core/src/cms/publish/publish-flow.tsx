'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'

import {
  useApolloClient,
  useQuery,
  useSubscription,
} from '@apollo/client/react'
import { noop } from 'es-toolkit'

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

/** Refetches the draft (and variant-op probes when `variantOps` is set) once per burst of publish events. */
function usePublishRefresh() {
  const client = useApolloClient()
  const [refresh] = useState(() => {
    let variantOps = false
    const scheduler = createBurstScheduler(
      () => {
        refetchDraftPublish(client).catch(noop)
        if (variantOps) {
          client
            .refetchQueries({
              include: 'active',
              onQueryUpdated: (oq) => oq.queryName === 'PendingVariantOp',
            })
            .catch(noop)
        }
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

export function PublishFlow({
  children,
  enabled,
}: {
  children: ReactNode
  enabled: boolean
}) {
  useQuery(DraftPublishQuery, {
    variables: DRAFT_PUBLISH_VARS,
    fetchPolicy: 'cache-first',
    skip: !enabled,
  })
  const refresh = usePublishRefresh()
  const { updateQuery: updateLatest } = useQuery(LatestSubmittedPublishQuery, {
    fetchPolicy: 'cache-first',
    skip: !enabled,
  })

  useSubscription(PublishOperationChangedSubscription, {
    skip: !enabled,
    onData({ data }) {
      const change = data.data?.publishOperationChanged
      if (change) refresh(change.affectsVariantOps)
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
        refresh(true)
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
