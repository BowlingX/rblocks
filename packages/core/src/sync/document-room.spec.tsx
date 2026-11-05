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
import { MAX_ROOMS_PER_SOCKET } from './room-limit/index.js'

vi.mock(
  '#app/auth/client.jsx',
  async () =>
    (await import('../app/auth/__tests__/use-session-mock.js'))
      .mockUseSessionModule,
)

const SYM = '00000000-0000-7000-8000-0000000000a1'
const LATE = '00000000-0000-7000-8000-0000000000a2'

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
    const symA = new Y.Doc({ guid: SYM })
    docA.getMap('refs').set('s', symA)
    const view = render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={docA} />
      </SocketWrapper>,
    )
    expect(providerMap(socket).get(SYM)?.document).toBe(symA)
    const symAProvider = providerMap(socket).get(SYM)!
    const destroySpy = vi.spyOn(symAProvider, 'destroy')

    const docB = new Y.Doc()
    const symB = new Y.Doc({ guid: SYM })
    docB.getMap('refs').set('s', symB)
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-b" document={docB} />
      </SocketWrapper>,
    )

    expect(providerMap(socket).get(SYM)?.document).toBe(symB)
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

    const late1 = new Y.Doc({ guid: LATE })
    act(() => {
      doc.getMap('refs').set(LATE, late1)
    })
    expect(providerMap(socket).get(LATE)?.document).toBe(late1)
    expect(attachedDocs(attachSpy, LATE)).toEqual([late1])

    const root = providerMap(socket).get('room-a')!
    act(() => {
      root.synced = true
    })
    act(() => {
      root.synced = false
      root.synced = true
    })
    expect(attachedDocs(attachSpy, LATE)).toEqual([late1])

    const lateProvider = providerMap(socket).get(LATE)!
    const destroySpy = vi.spyOn(lateProvider, 'destroy')
    const closesBefore = closeFrames(socket, LATE)

    act(() => {
      doc.getMap('refs').delete(LATE)
    })
    expect(providerMap(socket).get(LATE)).toBeUndefined()
    expect(destroySpy).toHaveBeenCalledTimes(1)
    expect(closeFrames(socket, LATE)).toBe(closesBefore + 1)

    const late2 = new Y.Doc({ guid: LATE })
    act(() => {
      doc.getMap('refs').set(LATE, late2)
    })
    expect(providerMap(socket).get(LATE)?.document).toBe(late2)
    expect(attachedDocs(attachSpy, LATE)).toEqual([late1, late2])
  })

  it('binds the provider to the instance that replaces a subdoc under the same key', () => {
    const socket = createStubSocket()
    const doc = new Y.Doc()
    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} />
      </SocketWrapper>,
    )

    const replacing = new Y.Doc({ guid: SYM })
    act(() => {
      doc.getMap('refs').set('a', new Y.Doc({ guid: SYM }))
    })
    act(() => {
      doc.getMap('refs').set('a', replacing)
    })

    expect(providerMap(socket).get(SYM)?.document).toBe(replacing)
  })
})

describe('DocumentRoom', () => {
  function authenticated(provider: HocuspocusProvider | undefined) {
    ;(provider as unknown as { isAuthenticated: boolean }).isAuthenticated =
      true
    return provider
  }

  function framesStopped() {
    const frames = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 0)
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    return frames
  }

  it('takes its room over from an unmounted one before a frame ran', () => {
    framesStopped()
    const socket = createStubSocket()
    const view = render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={new Y.Doc()} />
      </SocketWrapper>,
    )
    const leaving = authenticated(providerMap(socket).get('room-a'))!
    const destroySpy = vi.spyOn(leaving, 'destroy')
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom id={null} document={null} />
      </SocketWrapper>,
    )
    expect(providerMap(socket).get('room-a')).toBe(leaving)

    const reopened = new Y.Doc()
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom key="again" id="room-a" document={reopened} />
      </SocketWrapper>,
    )

    expect(destroySpy).toHaveBeenCalledOnce()
    expect(providerMap(socket).get('room-a')?.document).toBe(reopened)
    expect(closeFrames(socket, 'room-a')).toBe(1)
  })

  it('takes its room over when it remounts in the same commit', () => {
    framesStopped()
    const socket = createStubSocket()
    const document = new Y.Doc()
    const view = render(
      <SocketWrapper socket={socket}>
        <DocumentRoom key="first" id="room-a" document={document} />
      </SocketWrapper>,
    )
    const first = authenticated(providerMap(socket).get('room-a'))
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom key="second" id="room-a" document={document} />
      </SocketWrapper>,
    )
    expect(providerMap(socket).get('room-a')).not.toBe(first)
    expect(closeFrames(socket, 'room-a')).toBe(1)
  })

  it('keeps its room when the mounted room it took it from leaves later', async () => {
    const socket = createStubSocket()
    const predecessorDocument = new Y.Doc()
    const successorDocument = new Y.Doc()
    const predecessor = (
      <DocumentRoom key="first" id="room-a" document={predecessorDocument} />
    )
    const view = render(
      <SocketWrapper socket={socket}>{predecessor}</SocketWrapper>,
    )
    const leaving = providerMap(socket).get('room-a')!
    const destroySpy = vi.spyOn(leaving, 'destroy')
    view.rerender(
      <SocketWrapper socket={socket}>
        {predecessor}
        <DocumentRoom key="second" id="room-a" document={successorDocument} />
      </SocketWrapper>,
    )
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom key="second" id="room-a" document={successorDocument} />
      </SocketWrapper>,
    )
    await vi.waitFor(() => expect(destroySpy).toHaveBeenCalledOnce())
    expect(providerMap(socket).get('room-a')?.document).toBe(successorDocument)
    expect(closeFrames(socket, 'room-a')).toBe(0)
  })

  it('leaves its room once no frame came, as in a hidden page', () => {
    vi.useFakeTimers()
    try {
      framesStopped()
      const socket = createStubSocket()
      const view = render(
        <SocketWrapper socket={socket}>
          <DocumentRoom id="room-a" document={new Y.Doc()} />
        </SocketWrapper>,
      )
      view.unmount()
      expect(providerMap(socket).has('room-a')).toBe(true)
      vi.advanceTimersByTime(1000)
      expect(providerMap(socket).has('room-a')).toBe(false)
    } finally {
      vi.useRealTimers()
    }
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

  it('opens no room for a subdoc that is not a document id, nor past the per-socket cap', () => {
    const socket = createStubSocket()
    const doc = new Y.Doc()
    const refs = doc.getMap('refs')
    refs.set('forged', new Y.Doc({ guid: 'not-a-document' }))
    for (let i = 0; i < 201; i++) {
      const guid = `00000000-0000-7000-8000-${String(i).padStart(12, '0')}`
      refs.set(guid, new Y.Doc({ guid }))
    }
    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} />
      </SocketWrapper>,
    )

    expect(providerMap(socket).has('not-a-document')).toBe(false)
    expect(providerMap(socket).size).toBe(MAX_ROOMS_PER_SOCKET)
  })
})
