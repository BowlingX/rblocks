'use client'

import { useCallback, useState } from 'react'

import { useSubscription } from '@apollo/client/react'

import type {
  AssetClassificationStatus,
  AssetErrorReason,
  AssetState,
} from '#gql/graphql.js'

import { AssetChangedSubscription } from './operations.js'

const STATE_RANK: Record<AssetState, number> = {
  pending: 0,
  uploaded: 1,
  processing: 2,
  ready: 3,
  failed: 3,
  expired: 3,
}

const CLASSIFICATION_RANK: Record<AssetClassificationStatus, number> = {
  pending: 0,
  completed: 1,
  failed: 1,
  skipped: 1,
}

function classificationRank(status: AssetClassificationStatus | null) {
  return status === null ? 0 : CLASSIFICATION_RANK[status]
}

export interface AssetProcessingEntry {
  state: AssetState
  errorReason: AssetErrorReason | null
  classificationStatus: AssetClassificationStatus | null
}

export function applyAssetState(
  previous: ReadonlyMap<string, AssetProcessingEntry>,
  assetId: string,
  state: AssetState,
  errorReason: AssetErrorReason | null = null,
  classificationStatus: AssetClassificationStatus | null = null,
) {
  const current = previous.get(assetId)
  if (current != null) {
    const currentRank = STATE_RANK[current.state]
    const nextRank = STATE_RANK[state]
    if (nextRank < currentRank) return previous
    if (
      nextRank === currentRank &&
      classificationRank(classificationStatus) <=
        classificationRank(current.classificationStatus)
    ) {
      return previous
    }
  }
  return new Map([
    ...previous,
    [assetId, { state, errorReason, classificationStatus }],
  ])
}

export interface AssetProcessingResult {
  states: ReadonlyMap<string, AssetProcessingEntry>
  /** Required before a retry: tracking is monotonic, so the restarted lifecycle would otherwise be ignored. */
  reset: (assetId: string) => void
}

// Monotonic on purpose: an event for an earlier lifecycle stage never
// regresses a later one, so out-of-order subscription delivery is safe.
export function useAssetProcessing({
  skip = false,
  tracks,
}: {
  skip?: boolean
  /** Whether an event for this asset can matter to the caller; the subscription covers every asset, so the rest are dropped. */
  tracks: (assetId: string) => boolean
}) {
  const [states, setStates] = useState<
    ReadonlyMap<string, AssetProcessingEntry>
  >(() => new Map())

  const apply = useCallback(
    (
      assetId: string,
      state: AssetState,
      errorReason: AssetErrorReason | null,
      classificationStatus: AssetClassificationStatus | null,
    ) => {
      setStates((previous) =>
        applyAssetState(
          previous,
          assetId,
          state,
          errorReason,
          classificationStatus,
        ),
      )
    },
    [],
  )

  const reset = useCallback((assetId: string) => {
    setStates((previous) => {
      if (!previous.has(assetId)) return previous
      const next = new Map(previous)
      next.delete(assetId)
      return next
    })
  }, [])

  useSubscription(AssetChangedSubscription, {
    skip,
    ignoreResults: true,
    onData({ data }) {
      const changed = data.data?.assetChanged
      const asset = changed?.asset
      if (!asset || !tracks(asset.rowId)) return
      apply(
        asset.rowId,
        asset.state,
        asset.errorReason ?? null,
        asset.classificationStatus ?? null,
      )
    },
  })

  return { states, reset }
}

export { STATE_RANK as ASSET_STATE_RANK }
