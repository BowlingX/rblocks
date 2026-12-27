import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'

import {
  createAttachedProvider,
  createStubSocket,
} from './__tests__/collaboration-test-utils.js'
import { useCurrentRoomRefused } from './use-current-room-refused.js'

it('tells whether the server refused the open room', () => {
  const socket = createStubSocket()
  let provider: HocuspocusProvider = createAttachedProvider(socket, 'room-a')
  const { result, rerender } = renderHook(useCurrentRoomRefused, {
    wrapper: ({ children }) => (
      <HocuspocusRoomContext value={{ provider }}>
        {children}
      </HocuspocusRoomContext>
    ),
  })
  expect(result.current).toBe(false)

  act(() => provider.permissionDeniedHandler('permission-denied'))
  expect(result.current).toBe(true)

  provider = createAttachedProvider(socket, 'room-b')
  rerender()
  expect(result.current).toBe(false)
})
