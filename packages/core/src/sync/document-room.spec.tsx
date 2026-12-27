import { StrictMode } from 'react'

import {
  type HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from '../cms/__tests__/fixtures.js'
import { createPageDocument } from '../cms/document.js'
import {
  authAddresses,
  closeFrames,
  connectStubSocket,
  createStubSocket,
  providerMap,
  SocketWrapper,
} from './__tests__/collaboration-test-utils.js'
import { ANONYMOUS_AWARENESS_USER } from './awareness-user.js'
import { DocumentRoom } from './document-room.js'
import { MAX_ROOMS_PER_SOCKET } from './room-limit/index.js'
import { findRoom } from './session-provider.js'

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
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('SubdocSync', () => {
  it('rebinds the shared symbol room to the incoming subdoc instance on document switch', () => {
    const socket = createStubSocket()
    const docA = new Y.Doc()
    const symA = new Y.Doc({ guid: SYM })
    docA.getMap('refs').set('s', symA)
    const view = render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={docA} />
      </SocketWrapper>,
    )
    expect(findRoom(socket, SYM)?.document).toBe(symA)
    const destroySpy = vi.spyOn(findRoom(socket, SYM)!, 'destroy')

    const docB = new Y.Doc()
    const symB = new Y.Doc({ guid: SYM })
    docB.getMap('refs').set('s', symB)
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-b" document={docB} />
      </SocketWrapper>,
    )

    expect(findRoom(socket, SYM)?.document).toBe(symB)
    expect(destroySpy).toHaveBeenCalledTimes(1)
    expect(providerMap(socket).size).toBe(2)
  })

  it('acquires a late-added subdoc once and re-acquires it after removal', async () => {
    const socket = connectStubSocket(createStubSocket())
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
    expect(findRoom(socket, LATE)?.document).toBe(late1)
    expect(attachedDocs(attachSpy, LATE)).toEqual([late1])

    const root = findRoom(socket, 'room-a')!
    act(() => {
      root.synced = true
    })
    act(() => {
      root.synced = false
      root.synced = true
    })
    expect(attachedDocs(attachSpy, LATE)).toEqual([late1])

    const lateProvider = findRoom(socket, LATE)!
    const destroySpy = vi.spyOn(lateProvider, 'destroy')
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    const closesBefore = closeFrames(socket, LATE)

    act(() => {
      doc.getMap('refs').delete(LATE)
    })
    expect(findRoom(socket, LATE)).toBeUndefined()
    expect(destroySpy).toHaveBeenCalledTimes(1)
    expect(closeFrames(socket, LATE)).toBe(closesBefore + 1)

    const late2 = new Y.Doc({ guid: LATE })
    act(() => {
      doc.getMap('refs').set(LATE, late2)
    })
    expect(findRoom(socket, LATE)?.document).toBe(late2)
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

    expect(findRoom(socket, SYM)?.document).toBe(replacing)
  })

  it('opens the room of a stored subdoc once the document asks to load it', () => {
    const stored = new Y.Doc()
    stored.getMap('refs').set(SYM, new Y.Doc({ guid: SYM }))
    const socket = createStubSocket()
    const doc = new Y.Doc()
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(stored))
    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} />
      </SocketWrapper>,
    )
    const subdoc = doc.getMap<Y.Doc>('refs').get(SYM)!
    expect(findRoom(socket, SYM)).toBeUndefined()

    act(() => subdoc.load())

    expect(findRoom(socket, SYM)?.document).toBe(subdoc)
  })

  it('opens rooms for the symbols an arriving page references and none for one it dropped', () => {
    const stored = new Y.Doc()
    using page = createPageDocument({ ydoc: stored, registry: testRegistry })
    const refNodeId = page.addSymbolRef('root', SYM)
    page.addSymbolRef('root', LATE)
    page.deleteNode(refNodeId)

    const socket = createStubSocket()
    const doc = new Y.Doc()
    using opened = createPageDocument({ ydoc: doc, registry: testRegistry })
    render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={doc} />
      </SocketWrapper>,
    )
    act(() => Y.applyUpdate(doc, Y.encodeStateAsUpdate(stored)))

    expect(findRoom(socket, LATE)?.document).toBe(opened.getSymbolDoc(LATE))
    expect(findRoom(socket, SYM)).toBeUndefined()

    act(() => {
      opened.addSymbolRef('root', SYM)
    })
    expect(findRoom(socket, SYM)?.document).toBe(opened.getSymbolDoc(SYM))
  })
})

describe('DocumentRoom', () => {
  const settled = () => act(() => new Promise((resolve) => setTimeout(resolve)))

  it('leaves its room as it unmounts and lets its provider go shortly after', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const socket = createStubSocket()
    const view = render(
      <SocketWrapper socket={socket}>
        <DocumentRoom id="room-a" document={new Y.Doc()} />
      </SocketWrapper>,
    )
    const destroySpy = vi.spyOn(findRoom(socket, 'room-a')!, 'destroy')
    view.unmount()
    expect(providerMap(socket).size).toBe(0)
    expect(destroySpy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(10)
    expect(destroySpy).toHaveBeenCalledOnce()
  })

  it('joins its room again at once in a session of its own as it remounts', async () => {
    const socket = connectStubSocket(createStubSocket())
    const view = render(
      <SocketWrapper socket={socket}>
        <DocumentRoom key="first" id="room-a" document={new Y.Doc()} />
      </SocketWrapper>,
    )
    await settled()
    const reopened = new Y.Doc()
    view.rerender(
      <SocketWrapper socket={socket}>
        <DocumentRoom key="second" id="room-a" document={reopened} />
      </SocketWrapper>,
    )
    await settled()
    expect(closeFrames(socket, 'room-a')).toBe(1)
    expect(findRoom(socket, 'room-a')?.document).toBe(reopened)
    const [left, joined] = authAddresses(socket, 'room-a')
    expect(joined).toBe(findRoom(socket, 'room-a')?.effectiveName)
    expect(joined).not.toBe(left)
  })

  it('builds one provider and asks once for its room in StrictMode', async () => {
    const socket = connectStubSocket(createStubSocket())
    const listen = vi.spyOn(window, 'addEventListener')
    render(
      <StrictMode>
        <SocketWrapper socket={socket}>
          <DocumentRoom id="room-a" document={new Y.Doc()} />
        </SocketWrapper>
      </StrictMode>,
    )
    await settled()
    expect(
      listen.mock.calls.filter(([type]) => type === 'pagehide'),
    ).toHaveLength(1)
    expect(providerMap(socket).size).toBe(1)
    expect(closeFrames(socket, 'room-a')).toBe(0)
    const { effectiveName } = findRoom(socket, 'room-a')!
    expect(authAddresses(socket, 'room-a')).toEqual([effectiveName])
  })

  it('keeps its room when the mounted room before it leaves later', async () => {
    const socket = connectStubSocket(createStubSocket())
    const successorDocument = new Y.Doc()
    const predecessor = (
      <DocumentRoom key="first" id="room-a" document={new Y.Doc()} />
    )
    const successor = (
      <DocumentRoom key="second" id="room-a" document={successorDocument} />
    )
    const view = render(
      <SocketWrapper socket={socket}>{predecessor}</SocketWrapper>,
    )
    await settled()
    view.rerender(
      <SocketWrapper socket={socket}>
        {predecessor}
        {successor}
      </SocketWrapper>,
    )
    view.rerender(<SocketWrapper socket={socket}>{successor}</SocketWrapper>)
    expect(providerMap(socket).size).toBe(1)
    expect(findRoom(socket, 'room-a')?.document).toBe(successorDocument)
    expect(closeFrames(socket, 'room-a')).toBe(1)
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

    const provider = findRoom(socket, 'room-a')!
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

    const provider = findRoom(socket, 'room-a')!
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

    expect(findRoom(socket, 'not-a-document')).toBeUndefined()
    expect(providerMap(socket).size).toBe(MAX_ROOMS_PER_SOCKET)
  })
})
