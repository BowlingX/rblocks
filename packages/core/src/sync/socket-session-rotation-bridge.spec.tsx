import { type PropsWithChildren, useMemo } from 'react'

import type { HocuspocusProviderWebsocket } from '@hocuspocus/provider'

import { WebSocketStatus } from '@hocuspocus/provider'
import { HocuspocusContext } from '@hocuspocus/provider-react'
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import {
  recoverSession,
  registerSessionRecovery,
} from '#app/session-expired/session-recovery.js'

import { setSessionToken } from '../app/auth/__tests__/use-session-mock.js'
import { SocketSessionRotationBridge } from './socket-session-rotation-bridge.js'

vi.mock(
  '#app/auth/client.jsx',
  async () =>
    (await import('../app/auth/__tests__/use-session-mock.js'))
      .mockUseSessionModule,
)

function createFakeWebsocketProvider(status: WebSocketStatus) {
  const listeners = new Map<string, Set<(data: unknown) => void>>()
  const provider = {
    status,
    connect: vi.fn(),
    disconnect: vi.fn(),
    on: vi.fn((event: string, fn: (data: unknown) => void) => {
      const set = listeners.get(event) ?? new Set()
      set.add(fn)
      listeners.set(event, set)
    }),
    off: vi.fn((event: string, fn: (data: unknown) => void) => {
      listeners.get(event)?.delete(fn)
    }),
    emit: (event: string) => {
      for (const fn of listeners.get(event) ?? []) fn({})
    },
  }
  return provider
}

type FakeProvider = ReturnType<typeof createFakeWebsocketProvider>

function Wrapper({
  provider,
  children,
}: PropsWithChildren<{ provider: FakeProvider }>) {
  const value = useMemo(
    () => ({
      websocketProvider: provider as unknown as HocuspocusProviderWebsocket,
    }),
    [provider],
  )
  return <HocuspocusContext value={value}>{children}</HocuspocusContext>
}

function renderBridge(provider: FakeProvider) {
  const ui = () => (
    <Wrapper provider={provider}>
      <SocketSessionRotationBridge />
    </Wrapper>
  )
  const result = render(ui())
  return { rerenderBridge: () => result.rerender(ui()) }
}

describe('SocketSessionRotationBridge', () => {
  it('reconnects after the provider reports the disconnect', () => {
    const provider = createFakeWebsocketProvider(WebSocketStatus.Connected)
    setSessionToken('token-a')
    const { rerenderBridge } = renderBridge(provider)

    setSessionToken('token-b')
    rerenderBridge()

    expect(provider.disconnect).toHaveBeenCalledTimes(1)
    expect(provider.connect).not.toHaveBeenCalled()

    provider.emit('disconnect')
    expect(provider.connect).toHaveBeenCalledTimes(1)

    provider.emit('disconnect')
    expect(provider.connect).toHaveBeenCalledTimes(1)
  })

  it('connects directly when the socket is already disconnected', () => {
    const provider = createFakeWebsocketProvider(WebSocketStatus.Disconnected)
    setSessionToken('token-a')
    const { rerenderBridge } = renderBridge(provider)

    setSessionToken('token-b')
    rerenderBridge()

    expect(provider.disconnect).not.toHaveBeenCalled()
    expect(provider.connect).toHaveBeenCalledTimes(1)
  })

  it('reconnects once the refused session was renewed', async () => {
    const provider = createFakeWebsocketProvider(WebSocketStatus.Disconnected)
    setSessionToken('token-a')
    renderBridge(provider)
    const unregister = registerSessionRecovery(() => Promise.resolve(true))
    await recoverSession('collaboration')
    expect(provider.connect).toHaveBeenCalledTimes(1)
    unregister()
  })
})
