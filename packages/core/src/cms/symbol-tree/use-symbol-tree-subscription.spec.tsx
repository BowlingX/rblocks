import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'

import {
  changedData,
  createHarness,
  flush,
  subtreeMock,
  symbolRow,
} from './__tests__/apollo-harness.js'
import { useIsSymbolTrashed } from './use-is-symbol-trashed.js'
import { useSymbolNameMap } from './use-symbol-name-map.js'
import { useSymbolStackFallback } from './use-symbol-stack-fallback.js'
import { useSymbolTreeSubscription } from './use-symbol-tree-subscription.js'

const rowA = symbolRow({ rowId: 'row-a', documentId: 'doc-a', name: 'Alpha' })
const rowNew = symbolRow({
  rowId: 'row-new',
  documentId: 'doc-new',
  name: 'Fresh',
  orderIndex: 'a1',
})

describe('useSymbolTreeSubscription', () => {
  it('serves all consumers from one fetch and opens a remotely created symbol', async () => {
    const harness = createHarness([subtreeMock([rowA]), subtreeMock([rowNew])])
    const onMissing = vi.fn()

    const { result, rerender } = renderHook(
      ({ stack }: { stack: string[] }) => {
        useSymbolTreeSubscription()
        const names = useSymbolNameMap()
        useSymbolStackFallback(stack, useIsSymbolTrashed(), onMissing)
        return names
      },
      { wrapper: harness.wrapper, initialProps: { stack: [] as string[] } },
    )

    await waitFor(() => expect(result.current.get('doc-a')).toBe('Alpha'))
    expect(harness.fetchCount.current).toBe(1)

    act(() => {
      harness.subscriptionLink.simulateResult({
        result: { data: changedData('create', rowNew) },
      })
    })
    await waitFor(() => expect(result.current.get('doc-new')).toBe('Fresh'))

    rerender({ stack: ['doc-new'] })
    await flush()

    expect(onMissing).not.toHaveBeenCalled()
    expect(harness.fetchCount.current).toBe(1)

    rerender({ stack: ['doc-a'] })
    act(() => {
      harness.subscriptionLink.simulateResult({
        result: { data: changedData('delete', null, 'row-a') },
      })
    })
    await waitFor(() => expect(onMissing).toHaveBeenCalledTimes(1))
    await flush()

    expect(onMissing).toHaveBeenCalledTimes(1)
    expect(harness.fetchCount.current).toBe(2)
  })

  it('refetches the tree when the subscription socket reconnects', async () => {
    const harness = createHarness([
      subtreeMock([rowA]),
      subtreeMock([rowA, rowNew]),
    ])
    let reconnect = () => {}
    const onReconnected = (listener: () => void) => {
      reconnect = listener
      return () => {}
    }

    const { result } = renderHook(
      () => {
        useSymbolTreeSubscription()
        return useSymbolNameMap()
      },
      {
        wrapper: ({ children }) => (
          <SocketReconnectedContext value={onReconnected}>
            {harness.wrapper({ children })}
          </SocketReconnectedContext>
        ),
      },
    )
    await waitFor(() => expect(result.current.get('doc-a')).toBe('Alpha'))

    act(() => reconnect())
    await waitFor(() => expect(result.current.get('doc-new')).toBe('Fresh'))
    expect(harness.fetchCount.current).toBe(2)
  })

  it('keeps the newest refresh when an older one resolves after it', async () => {
    const harness = createHarness([
      subtreeMock([rowA]),
      subtreeMock([rowA], 200),
      subtreeMock([rowA, rowNew]),
    ])
    let reconnect = () => {}
    const onReconnected = (listener: () => void) => {
      reconnect = listener
      return () => {}
    }
    const { result } = renderHook(
      () => {
        useSymbolTreeSubscription()
        return useSymbolNameMap()
      },
      {
        wrapper: ({ children }) => (
          <SocketReconnectedContext value={onReconnected}>
            {harness.wrapper({ children })}
          </SocketReconnectedContext>
        ),
      },
    )
    await waitFor(() => expect(result.current.get('doc-a')).toBe('Alpha'))

    act(() => reconnect())
    await waitFor(() => expect(harness.fetchCount.current).toBe(2))
    act(() => reconnect())
    await waitFor(() => expect(result.current.get('doc-new')).toBe('Fresh'))
    await new Promise((resolve) => setTimeout(resolve, 300))

    expect(result.current.get('doc-new')).toBe('Fresh')
  })

  it('does not refetch when the shell remounts', async () => {
    const harness = createHarness([subtreeMock([rowA])])

    const first = renderHook(() => useSymbolTreeSubscription(), {
      wrapper: harness.wrapper,
    })
    await waitFor(() => expect(harness.fetchCount.current).toBe(1))
    first.unmount()

    const second = renderHook(
      () => {
        useSymbolTreeSubscription()
        return useSymbolNameMap()
      },
      { wrapper: harness.wrapper },
    )
    await waitFor(() =>
      expect(second.result.current.get('doc-a')).toBe('Alpha'),
    )
    expect(harness.fetchCount.current).toBe(1)
  })
})

describe('useIsSymbolTrashed', () => {
  it('follows a symbol into the trash and back out on restore', async () => {
    const harness = createHarness([
      subtreeMock([rowA]),
      subtreeMock([rowA], undefined, 'row-a'),
    ])
    const { result } = renderHook(
      () => {
        useSymbolTreeSubscription()
        return useIsSymbolTrashed()
      },
      { wrapper: harness.wrapper },
    )
    await waitFor(() => expect(result.current?.('doc-a')).toBe(false))

    act(() => {
      harness.subscriptionLink.simulateResult({
        result: { data: changedData('delete', null, 'row-a') },
      })
    })
    await waitFor(() => expect(result.current?.('doc-a')).toBe(true))

    act(() => {
      harness.subscriptionLink.simulateResult({
        result: { data: changedData('subtree', null, 'row-a') },
      })
    })
    await waitFor(() => expect(result.current?.('doc-a')).toBe(false))
  })
})
