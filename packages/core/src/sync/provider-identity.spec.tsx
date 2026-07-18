import { HocuspocusRoom } from '@hocuspocus/provider-react'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  closeFrames,
  createAttachedProvider,
  createStubSocket,
  providerMap,
  SocketWrapper,
} from './__tests__/collaboration-test-utils.js'

afterEach(() => {
  vi.useRealTimers()
})

describe('shared websocket provider identity', () => {
  it('does not let a stale provider detach evict the freshly attached provider for the same room', () => {
    const socket = createStubSocket()
    const stale = createAttachedProvider(socket, 'sym')
    const live = createAttachedProvider(socket, 'sym')
    const closesBefore = closeFrames(socket, 'sym')

    stale.destroy()

    expect(providerMap(socket).get('sym')).toBe(live)
    expect(closeFrames(socket, 'sym')).toBe(closesBefore)
  })

  it('keeps the remounted room provider attached when the previous room instance is destroyed late', () => {
    vi.useFakeTimers()
    const socket = createStubSocket()
    const firstDoc = new Y.Doc()
    const first = render(
      <SocketWrapper socket={socket}>
        <HocuspocusRoom name="sym" document={firstDoc}>
          {null}
        </HocuspocusRoom>
      </SocketWrapper>,
    )
    first.unmount()

    const secondDoc = new Y.Doc()
    const second = render(
      <SocketWrapper socket={socket}>
        <HocuspocusRoom name="sym" document={secondDoc}>
          {null}
        </HocuspocusRoom>
      </SocketWrapper>,
    )
    const live = providerMap(socket).get('sym')
    expect(live).toBeDefined()
    const closesBefore = closeFrames(socket, 'sym')

    vi.advanceTimersByTime(1)

    expect(providerMap(socket).get('sym')).toBe(live)
    expect(closeFrames(socket, 'sym')).toBe(closesBefore)

    second.unmount()
    vi.advanceTimersByTime(1)
  })
})
