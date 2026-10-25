import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { AssetState } from '#gql/graphql.js'

import type { AssetProcessingEntry } from './use-asset-processing.js'

import { createHarness } from '../../symbol-tree/__tests__/apollo-harness.js'
import { applyAssetState, useAssetProcessing } from './use-asset-processing.js'

const empty: ReadonlyMap<string, AssetProcessingEntry> = new Map()

describe('applyAssetState', () => {
  it('records new states', () => {
    const next = applyAssetState(empty, 'a', 'uploaded')
    expect(next.get('a')).toEqual({
      state: 'uploaded',
      errorReason: null,
      classificationStatus: null,
    })
  })

  it('advances along the lifecycle', () => {
    let map = applyAssetState(empty, 'a', 'uploaded')
    map = applyAssetState(map, 'a', 'processing')
    map = applyAssetState(map, 'a', 'ready')
    expect(map.get('a')?.state).toBe('ready')
  })

  it('never regresses on out-of-order events', () => {
    let map = applyAssetState(empty, 'a', 'ready')
    const same = applyAssetState(map, 'a', 'processing')
    expect(same).toBe(map)
    map = applyAssetState(map, 'a', 'uploaded')
    expect(map.get('a')?.state).toBe('ready')
  })

  it('keeps terminal failure and its reason over late lifecycle events', () => {
    let map = applyAssetState(empty, 'a', 'failed', 'mime_mismatch')
    map = applyAssetState(map, 'a', 'processing')
    expect(map.get('a')).toEqual({
      state: 'failed',
      errorReason: 'mime_mismatch',
      classificationStatus: null,
    })
  })

  it('advances classification within the same state', () => {
    let map = applyAssetState(empty, 'a', 'ready', null, 'pending')
    expect(map.get('a')?.classificationStatus).toBe('pending')
    map = applyAssetState(map, 'a', 'ready', null, 'completed')
    expect(map.get('a')?.classificationStatus).toBe('completed')
    expect(applyAssetState(map, 'a', 'ready', null, 'pending')).toBe(map)
  })

  it('drops duplicate same-state events without classification progress', () => {
    const map = applyAssetState(empty, 'a', 'ready', null, 'pending')
    expect(applyAssetState(map, 'a', 'ready', null, 'pending')).toBe(map)
  })

  it('tracks assets independently', () => {
    let map = applyAssetState(empty, 'a', 'ready')
    map = applyAssetState(map, 'b', 'uploaded')
    expect(map.get('a')?.state).toBe('ready')
    expect(map.get('b')?.state).toBe('uploaded')
  })

  it('returns the same reference when nothing changes', () => {
    const map = applyAssetState(empty, 'a', 'processing')
    expect(applyAssetState(map, 'a', 'uploaded')).toBe(map)
  })
})

function assetChanged(rowId: string, state: AssetState) {
  return {
    result: {
      data: {
        assetChanged: {
          __typename: 'AssetChangedPayload',
          event: 'update',
          id: rowId,
          asset: {
            __typename: 'ImageAsset',
            rowId,
            state,
            errorReason: null,
            classificationStatus: 'pending',
          },
        },
      },
    },
  }
}

describe('useAssetProcessing', () => {
  it('records events for tracked assets only and leaves the rest without a render', async () => {
    const { wrapper, subscriptionLink } = createHarness()
    let renders = 0
    const { result } = renderHook(
      () => {
        renders += 1
        return useAssetProcessing({ tracks: (assetId) => assetId === 'mine' })
      },
      { wrapper },
    )
    await waitFor(() => expect(subscriptionLink.operation).toBeDefined())
    const settled = renders

    subscriptionLink.simulateResult(assetChanged('other', 'ready'))
    subscriptionLink.simulateResult(assetChanged('mine', 'processing'))
    await waitFor(() =>
      expect(result.current.states.get('mine')?.state).toBe('processing'),
    )
    expect(result.current.states.has('other')).toBe(false)
    expect(renders).toBe(settled + 1)
  })
})
