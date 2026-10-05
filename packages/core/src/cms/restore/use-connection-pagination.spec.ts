import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'

import { useConnectionPagination } from './use-connection-pagination.js'

it('settles a failed page load instead of rejecting', async () => {
  const connection = {
    pageInfo: { hasNextPage: true, endCursor: 'c1' },
    totalCount: 2,
  }
  const { result } = renderHook(() =>
    useConnectionPagination(connection, () =>
      Promise.reject(new Error('Store reset while query was in flight')),
    ),
  )

  await act(() => result.current.loadMore())
  expect(result.current.loadingMore).toBe(false)
})
