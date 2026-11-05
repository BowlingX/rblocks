import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import {
  recoverSession,
  registerSessionRecovery,
} from '#app/session-expired/session-recovery.js'

import { SessionRecoveryBridge } from './session-recovery-bridge.js'

function createFakeRoom() {
  const listeners = new Map<string, Set<() => void>>()
  return {
    on: (event: string, listener: () => void) => {
      const set = listeners.get(event) ?? new Set()
      set.add(listener)
      listeners.set(event, set)
    },
    off: (event: string, listener: () => void) => {
      listeners.get(event)?.delete(listener)
    },
    emit: (event: string) => {
      for (const listener of listeners.get(event) ?? []) listener()
    },
  }
}

function renderRoom() {
  const room = createFakeRoom()
  const value = { provider: room as unknown as HocuspocusProvider }
  render(
    <HocuspocusRoomContext value={value}>
      <SessionRecoveryBridge />
    </HocuspocusRoomContext>,
  )
  return room
}

let unregister = () => {}

afterEach(() => {
  unregister()
})

it('renews a refused room once and not again for a socket opened before that renewal', async () => {
  const recovery = vi.fn(() => Promise.resolve(true))
  unregister = registerSessionRecovery(recovery)
  const room = renderRoom()
  act(() => room.emit('open'))
  expect(await recoverSession('graphql')).toBe(true)
  expect(recovery).toHaveBeenCalledOnce()

  act(() => room.emit('authenticationFailed'))
  await new Promise((resolve) => setTimeout(resolve))
  expect(recovery).toHaveBeenCalledOnce()

  act(() => room.emit('open'))
  act(() => room.emit('authenticationFailed'))
  await vi.waitFor(() => expect(recovery).toHaveBeenCalledTimes(2))
})

it('leaves a room refused after a renewal that could not renew until it authenticates anew', async () => {
  const recovery = vi.fn(() => Promise.resolve(false))
  unregister = registerSessionRecovery(recovery)
  const room = renderRoom()
  act(() => room.emit('open'))
  expect(await recoverSession('graphql')).toBe(false)

  act(() => room.emit('authenticationFailed'))
  await new Promise((resolve) => setTimeout(resolve))
  expect(recovery).toHaveBeenCalledOnce()

  act(() => room.emit('open'))
  act(() => room.emit('authenticationFailed'))
  await vi.waitFor(() => expect(recovery).toHaveBeenCalledTimes(2))
  expect(recovery).toHaveBeenLastCalledWith('collaboration')
})
