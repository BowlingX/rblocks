import {
  type HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import * as Y from 'yjs'

import {
  closeFrames,
  createStubSocket,
  providerMap,
  SocketWrapper,
} from './__tests__/collaboration-test-utils.js'
import { ANONYMOUS_AWARENESS_USER } from './awareness-user.js'
import { DocumentRoom } from './document-room.js'

vi.mock(
  '#app/auth/client.jsx',
  async () =>
    (await import('../app/auth/__tests__/use-session-mock.js'))
      .mockUseSessionModule,
)

function attachedDocs(spy: MockInstance, name: string) {
  return spy.mock.calls
    .map(([provider]) => provider as HocuspocusProvider)
    .filter((provider) => provider.configuration.name === name)
    .map((provider) => provider.document)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SubdocSync', () => {
  it('rebinds the shared symbol room to the incoming subdoc instance on document switch', () => {
    const socket = createStubSocket()
    const attachSpy = vi.spyOn(HocuspocusProviderWebsocket.prototype, 'attach')
    const detachSpy = vi.spyOn(HocuspocusProviderWebsocket.prototype, 'detach')

    const docA = new Y.Doc()
    const symA = new Y.Doc({ guid: 'sym' })
    docA.getMap('refs').set('s', symA)
    const view = render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={docA} />
      </SocketWrapper>,
    )
    expect(providerMap(socket).get('sym')?.document).toBe(symA)
    const symAProvider = providerMap(socket).get('sym')!
    const destroySpy = vi.spyOn(symAProvider, 'destroy')

    const docB = new Y.Doc()
    const symB = new Y.Doc({ guid: 'sym' })
    docB.getMap('refs').set('s', symB)
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-b" document={docB} />
      </SocketWrapper>,
    )

    expect(providerMap(socket).get('sym')?.document).toBe(symB)
    expect(destroySpy).toHaveBeenCalledTimes(1)
    const detachOfSymA = detachSpy.mock.calls.findIndex(
      ([provider]) => (provider as HocuspocusProvider).document === symA,
    )
    const attachOfSymB = attachSpy.mock.calls.findIndex(
      ([provider]) => (provider as HocuspocusProvider).document === symB,
    )
    expect(detachOfSymA).toBeGreaterThanOrEqual(0)
    expect(attachOfSymB).toBeGreaterThanOrEqual(0)
    expect(detachSpy.mock.invocationCallOrder[detachOfSymA]!).toBeLessThan(
      attachSpy.mock.invocationCallOrder[attachOfSymB]!,
    )
  })

  it('acquires a late-added subdoc once and re-acquires it after removal', () => {
    const socket = createStubSocket()
    const attachSpy = vi.spyOn(HocuspocusProviderWebsocket.prototype, 'attach')

    const doc = new Y.Doc()
    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} />
      </SocketWrapper>,
    )

    const late1 = new Y.Doc({ guid: 'late' })
    act(() => {
      doc.getMap('refs').set('late', late1)
    })
    expect(providerMap(socket).get('late')?.document).toBe(late1)
    expect(attachedDocs(attachSpy, 'late')).toEqual([late1])

    const root = providerMap(socket).get('room-a')!
    act(() => {
      root.synced = true
    })
    act(() => {
      root.synced = false
      root.synced = true
    })
    expect(attachedDocs(attachSpy, 'late')).toEqual([late1])

    const lateProvider = providerMap(socket).get('late')!
    const destroySpy = vi.spyOn(lateProvider, 'destroy')
    const closesBefore = closeFrames(socket, 'late')

    act(() => {
      doc.getMap('refs').delete('late')
    })
    expect(providerMap(socket).get('late')).toBeUndefined()
    expect(destroySpy).toHaveBeenCalledTimes(1)
    expect(closeFrames(socket, 'late')).toBe(closesBefore + 1)

    const late2 = new Y.Doc({ guid: 'late' })
    act(() => {
      doc.getMap('refs').set('late', late2)
    })
    expect(providerMap(socket).get('late')?.document).toBe(late2)
    expect(attachedDocs(attachSpy, 'late')).toEqual([late1, late2])
  })

  it('binds the provider to the instance that replaces a subdoc under the same key', () => {
    const socket = createStubSocket()
    const doc = new Y.Doc()
    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} />
      </SocketWrapper>,
    )

    const replacing = new Y.Doc({ guid: 'sym' })
    act(() => {
      doc.getMap('refs').set('a', new Y.Doc({ guid: 'sym' }))
    })
    act(() => {
      doc.getMap('refs').set('a', replacing)
    })

    expect(providerMap(socket).get('sym')?.document).toBe(replacing)
  })
})

describe('AwarenessUserBridge', () => {
  it('publishes the passed user and republishes it after reconnect', () => {
    const socket = createStubSocket()
    const doc = new Y.Doc()
    const user = { name: 'Ada Lovelace', color: '#123456' }

    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} user={user} />
      </SocketWrapper>,
    )

    const provider = providerMap(socket).get('room-a')!
    expect(provider.awareness?.getLocalState()?.['user']).toEqual(user)

    act(() => {
      provider.awareness?.setLocalState(null)
    })
    expect(provider.awareness?.getLocalState()).toBeNull()

    act(() => {
      ;(provider as unknown as { emit: (event: string) => void }).emit(
        'connect',
      )
    })
    expect(provider.awareness?.getLocalState()?.['user']).toEqual(user)
  })

  it('publishes the anonymous fallback without a user prop', () => {
    const socket = createStubSocket()
    const doc = new Y.Doc()

    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} />
      </SocketWrapper>,
    )

    const provider = providerMap(socket).get('room-a')!
    expect(provider.awareness?.getLocalState()?.['user']).toEqual(
      ANONYMOUS_AWARENESS_USER,
    )
  })
})
