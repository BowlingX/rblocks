import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  createAttachedProvider,
  createStubSocket,
  RoomWrapper,
} from './__tests__/collaboration-test-utils.js'
import { useCurrentRoomSynced } from './use-current-room-synced.js'

function Probe({ ydoc }: { ydoc: Y.Doc | null }) {
  const synced = useCurrentRoomSynced(ydoc)
  return <output data-testid="synced">{String(synced)}</output>
}

afterEach(() => {
  cleanup()
})

describe('useCurrentRoomSynced', () => {
  it('reads true from an already-synced provider without waiting for a synced event', () => {
    const doc = new Y.Doc()
    const provider = createAttachedProvider(createStubSocket(), 'room', doc)
    provider.synced = true

    render(
      <RoomWrapper provider={provider}>
        <Probe ydoc={doc} />
      </RoomWrapper>,
    )
    expect(screen.getByTestId('synced').textContent).toBe('true')
  })

  it('flips on the synced event for the current doc', () => {
    const doc = new Y.Doc()
    const provider = createAttachedProvider(createStubSocket(), 'room', doc)

    render(
      <RoomWrapper provider={provider}>
        <Probe ydoc={doc} />
      </RoomWrapper>,
    )
    expect(screen.getByTestId('synced').textContent).toBe('false')

    act(() => {
      provider.synced = true
    })
    expect(screen.getByTestId('synced').textContent).toBe('true')
  })

  it('ignores a synced provider bound to a different doc', () => {
    const provider = createAttachedProvider(createStubSocket(), 'room')

    render(
      <RoomWrapper provider={provider}>
        <Probe ydoc={new Y.Doc()} />
      </RoomWrapper>,
    )
    act(() => {
      provider.synced = true
    })
    expect(screen.getByTestId('synced').textContent).toBe('false')
  })

  it('reads false outside a room and without a doc', () => {
    const provider = createAttachedProvider(createStubSocket(), 'room')
    provider.synced = true

    render(<Probe ydoc={new Y.Doc()} />)
    expect(screen.getByTestId('synced').textContent).toBe('false')
    cleanup()

    render(
      <RoomWrapper provider={provider}>
        <Probe ydoc={null} />
      </RoomWrapper>,
    )
    expect(screen.getByTestId('synced').textContent).toBe('false')
  })
})
