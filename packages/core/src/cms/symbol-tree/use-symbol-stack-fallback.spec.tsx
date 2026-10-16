import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import {
  createHarness,
  flush,
  seed,
  subtreeData,
  subtreeMock,
  symbolRow,
} from './__tests__/apollo-harness.js'
import { symbolTreeDescriptor } from './descriptor.js'
import { useIsSymbolTrashed } from './use-is-symbol-trashed.js'
import { useSymbolStackFallback } from './use-symbol-stack-fallback.js'

const rowA = symbolRow({ rowId: 'row-a', documentId: 'doc-a', name: 'Alpha' })
const rowB = symbolRow({
  rowId: 'row-b',
  documentId: 'doc-b',
  name: 'Beta',
  orderIndex: 'a1',
})
const rowS = symbolRow({
  rowId: 'row-s',
  documentId: 'doc-s',
  name: 'Star',
  orderIndex: 'a2',
})

function renderFallback(
  harness: ReturnType<typeof createHarness>,
  stack: string[],
) {
  const onMissing = vi.fn()
  const view = renderHook(
    (props: { stack: string[] }) =>
      useSymbolStackFallback(props.stack, useIsSymbolTrashed(), onMissing),
    { wrapper: harness.wrapper, initialProps: { stack } },
  )
  return { ...view, onMissing }
}

describe('useSymbolStackFallback', () => {
  it('does nothing when every stacked symbol exists in the cached tree', async () => {
    const harness = createHarness()
    seed(harness.client, [rowA, rowS])

    const { onMissing } = renderFallback(harness, ['doc-s'])
    await flush()

    expect(onMissing).not.toHaveBeenCalled()
    expect(harness.fetchCount.current).toBe(0)
  })

  it('waits while the tree is not yet in the cache', async () => {
    const harness = createHarness()

    const { onMissing } = renderFallback(harness, ['doc-s'])
    await flush()
    expect(onMissing).not.toHaveBeenCalled()
    expect(harness.fetchCount.current).toBe(0)

    act(() => {
      seed(harness.client, [rowS])
    })
    await flush()
    expect(onMissing).not.toHaveBeenCalled()
    expect(harness.fetchCount.current).toBe(0)
  })

  it('verifies a suspected miss with one refetch and stays silent when it appears', async () => {
    const harness = createHarness([subtreeMock([rowA, rowS])])
    seed(harness.client, [rowA])

    const { onMissing } = renderFallback(harness, ['doc-s'])
    await waitFor(() => expect(harness.fetchCount.current).toBe(1))
    await flush()

    expect(onMissing).not.toHaveBeenCalled()
    const cached = harness.client.readQuery({
      query: symbolTreeDescriptor.operations.fetchSubtree,
      variables: { rootId: null },
    })
    expect(cached?.subtree?.nodes).toHaveLength(2)
  })

  it('judges the verification on server truth, not an optimistic overlay', async () => {
    const harness = createHarness([subtreeMock([rowA, rowS])])
    seed(harness.client, [rowA, rowS])
    harness.client.cache.recordOptimisticTransaction((cache) => {
      cache.writeQuery({
        query: symbolTreeDescriptor.operations.fetchSubtree,
        variables: { rootId: null },
        data: subtreeData([rowA]),
      })
    }, 'optimistic-delete')

    const { onMissing } = renderFallback(harness, ['doc-s'])
    await waitFor(() => expect(harness.fetchCount.current).toBe(1))
    await flush()

    expect(onMissing).not.toHaveBeenCalled()
    expect(harness.fetchCount.current).toBe(1)
  })

  it('falls back exactly once when the refetch confirms the miss', async () => {
    const harness = createHarness([subtreeMock([rowA, rowB])])
    seed(harness.client, [rowA])

    const { onMissing } = renderFallback(harness, ['doc-s'])
    await waitFor(() => expect(onMissing).toHaveBeenCalledTimes(1))
    await flush(30)

    expect(onMissing).toHaveBeenCalledTimes(1)
    expect(harness.fetchCount.current).toBe(1)
  })

  it('ignores a verification superseded by a stack change', async () => {
    const harness = createHarness([subtreeMock([rowA], 20)])
    seed(harness.client, [rowA])

    const { onMissing, rerender } = renderFallback(harness, ['doc-x'])
    rerender({ stack: ['doc-a'] })
    await flush(50)

    expect(onMissing).not.toHaveBeenCalled()
    expect(harness.fetchCount.current).toBe(1)
  })

  it('never falls back when unmounted during verification', async () => {
    const harness = createHarness([subtreeMock([rowA], 20)])
    seed(harness.client, [rowA])

    const { onMissing, unmount } = renderFallback(harness, ['doc-s'])
    unmount()
    await flush(50)

    expect(onMissing).not.toHaveBeenCalled()
  })
})
