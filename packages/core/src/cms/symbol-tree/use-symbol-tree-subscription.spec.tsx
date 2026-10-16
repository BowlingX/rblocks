import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { SocketConnectedContext } from '#cms/apollo/socket-connected.js'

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

  it('refetches the tree whenever the subscription socket connects', async () => {
    const harness = createHarness([
      subtreeMock([rowA]),
      subtreeMock([rowA, rowNew]),
    ])
    const listeners = new Set<() => void>()
    const onConnected = (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    }

    const { result } = renderHook(
      () => {
        useSymbolTreeSubscription()
        return useSymbolNameMap()
      },
      {
        wrapper: ({ children }) => (
          <SocketConnectedContext value={onConnected}>
            {harness.wrapper({ children })}
          </SocketConnectedContext>
        ),
      },
    )
    await waitFor(() => expect(result.current.get('doc-a')).toBe('Alpha'))

    act(() => {
      for (const listener of listeners) listener()
    })
    await waitFor(() => expect(result.current.get('doc-new')).toBe('Fresh'))
    expect(harness.fetchCount.current).toBe(2)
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
