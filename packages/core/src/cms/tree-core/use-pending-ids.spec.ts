import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'

import { usePendingIds } from './use-pending-ids.js'

it('refuses a second operation on an id until the first settles', () => {
  const { result } = renderHook(() => usePendingIds())
  const noop = () => {}
  let first: ReturnType<typeof result.current.track> = null
  act(() => {
    first = result.current.track('a', noop)
    expect(result.current.track('a', noop)).toBeNull()
  })
  expect(result.current.ids.has('a')).toBe(true)
  act(() => first?.onCompleted())
  expect(result.current.ids.has('a')).toBe(false)
})
