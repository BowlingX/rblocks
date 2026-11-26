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

interface ObservedAsset {
  rowId: string
  state: AssetState
  errorReason?: AssetErrorReason | null
  classificationStatus?: AssetClassificationStatus | null
}

function deletedIdOf(
  changed: { event?: string | null; id?: string | null } | null | undefined,
) {
  return changed?.event === 'delete' ? changed.id : null
}

// Monotonic on purpose: an event for an earlier lifecycle stage never
// regresses a later one, so out-of-order subscription delivery is safe.
export function useAssetProcessing({
  skip = false,
  tracks,
  onGone,
}: {
  skip?: boolean
  /** Whether an event for this asset can matter to the caller; the subscription covers every asset, so the rest are dropped. */
  tracks: (assetId: string) => boolean
  /** Called when the row of a tracked asset was deleted. */
  onGone?: (assetId: string) => void
}) {
  const [states, setStates] = useState<
    ReadonlyMap<string, AssetProcessingEntry>
  >(() => new Map())

  const record = useCallback((asset: ObservedAsset) => {
    setStates((previous) =>
      applyAssetState(
        previous,
        asset.rowId,
        asset.state,
        asset.errorReason ?? null,
        asset.classificationStatus ?? null,
      ),
    )
  }, [])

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
      const deletedId = deletedIdOf(changed)
      if (deletedId && tracks(deletedId)) {
        onGone?.(deletedId)
        return
      }
      const asset = changed?.asset
      if (asset && tracks(asset.rowId)) record(asset)
    },
  })

  return {
    states,
    /** Required before a retry: tracking is monotonic, so the restarted lifecycle would otherwise be ignored. */
    reset,
    /** Feeds in a state read outside the subscription, e.g. after a reconnect. */
    record,
  }
}

export { STATE_RANK as ASSET_STATE_RANK }
