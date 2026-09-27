import type { MockLink } from '@apollo/client/testing'

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  createHarness,
  flush,
} from '../symbol-tree/__tests__/apollo-harness.js'
import { PendingVariantOpQuery } from './operations.js'
import {
  evictPendingVariantOps,
  useHasPendingVariantOp,
} from './use-pending-variant-op.js'

function probeMock(queued: boolean): MockLink.MockedResponse {
  return {
    request: {
      query: PendingVariantOpQuery,
      variables: { targetId: 'v1', operation: 'publish_content' },
    },
    result: {
      data: {
        draftPublish: {
          __typename: 'Publish',
          rowId: 'p1',
          publishOperations: {
            __typename: 'PublishOperationConnection',
            nodes: queued
              ? [{ __typename: 'PublishOperationPublishContent', rowId: 'op1' }]
              : [],
          },
        },
      },
    },
  }
}

function renderProbe(harness: ReturnType<typeof createHarness>) {
  return renderHook(() => useHasPendingVariantOp('v1', 'publish_content'), {
    wrapper: harness.wrapper,
  })
}

describe('evictPendingVariantOps', () => {
  it('refetches a mounted probe', async () => {
    const harness = createHarness([probeMock(false), probeMock(true)])
    const { result } = renderProbe(harness)
    await flush()

    act(() => evictPendingVariantOps(harness.client.cache))

    await waitFor(() => expect(result.current).toBe(true))
  })

  it('makes an unmounted probe fetch again on its next mount', async () => {
    const harness = createHarness([probeMock(false), probeMock(true)])
    const first = renderProbe(harness)
    await flush()
    first.unmount()

    evictPendingVariantOps(harness.client.cache)
    const { result } = renderProbe(harness)

    await waitFor(() => expect(result.current).toBe(true))
  })

  it('keeps the probes of other variants', async () => {
    const harness = createHarness([probeMock(true)])
    const first = renderProbe(harness)
    await waitFor(() => expect(first.result.current).toBe(true))
    first.unmount()

    evictPendingVariantOps(harness.client.cache, 'other-variant')
    const { result } = renderProbe(harness)

    await flush()
    expect(result.current).toBe(true)
  })
})
