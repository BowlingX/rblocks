import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { useConnectionPagination } from './use-connection-pagination.js'

const page = (endCursor: string) => ({
  pageInfo: { hasNextPage: true, endCursor },
  totalCount: 4,
})

it('settles a failed page load instead of rejecting', async () => {
  const connection = page('c1')
  const { result } = renderHook(() =>
    useConnectionPagination(connection, () =>
      Promise.reject(new Error('Store reset while query was in flight')),
    ),
  )

  await act(() => result.current.loadMore())
  expect(result.current.loadingMore).toBe(false)
})

it('requests a page once and keeps loading until it arrives', async () => {
  const fetchMore = vi.fn(() => Promise.resolve())
  const { result, rerender } = renderHook(
    ({ connection }) => useConnectionPagination(connection, fetchMore),
    { initialProps: { connection: page('c1') } },
  )

  await act(() => result.current.loadMore())
  await act(() => result.current.loadMore())
  expect(fetchMore).toHaveBeenCalledTimes(1)
  expect(result.current.loadingMore).toBe(true)

  rerender({ connection: page('c2') })
  expect(result.current.loadingMore).toBe(false)
  await act(() => result.current.loadMore())
  expect(fetchMore).toHaveBeenLastCalledWith('c2')
})
