import { createElement, type PropsWithChildren } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { act, render, screen } from '@testing-library/react'
import { renderHook } from '@testing-library/react'
import { Editor } from '@tiptap/core'
import { yCursorPluginKey } from '@tiptap/y-tiptap'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { RemoteCaretFlags } from './remote-caret-flags.js'
import { useTiptapExtensions } from './use-tiptap-extensions.js'

type RemoteState = { user?: { name: string; color: string }; cursor?: unknown }

function createHarness() {
  const ydoc = new Y.Doc()
  const fragment = ydoc.getXmlFragment('field')
  const paragraph = new Y.XmlElement('paragraph')
  const text = new Y.XmlText()
  text.insert(0, 'Hello world')
  paragraph.insert(0, [text])
  fragment.push([paragraph])

  const states = new Map<number, RemoteState>()
  const awareness = {
    setLocalStateField: () => {},
    getLocalState: () => null,
    getStates: () => states,
    on: () => {},
    off: () => {},
  }
  const provider = { awareness } as unknown as HocuspocusProvider
  const contextValue = { provider }

  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(
      HocuspocusRoomContext.Provider,
      { value: contextValue },
      children,
    )

  const { result } = renderHook(
    () => useTiptapExtensions({ fragment, interaction: 'readonly' }),
    { wrapper },
  )
  const editor = new Editor({ extensions: result.current, editable: false })

  const setRemoteCursor = (clientId: number, state: RemoteState | null) => {
    if (state) states.set(clientId, state)
    else states.delete(clientId)
    act(() => {
      editor.view.dispatch(
        editor.state.tr.setMeta(yCursorPluginKey, { awarenessUpdated: true }),
      )
    })
  }

  const remoteState = (name: string, color: string): RemoteState => ({
    user: { name, color },
    cursor: {
      anchor: Y.relativePositionToJSON(
        Y.createRelativePositionFromTypeIndex(text, 1),
      ),
      head: Y.relativePositionToJSON(
        Y.createRelativePositionFromTypeIndex(text, 1),
      ),
    },
  })

  return { ydoc, editor, wrapper, setRemoteCursor, remoteState }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('RemoteCaretFlags', () => {
  it('portals a name flag into the document body for a remote caret', () => {
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } =
      createHarness()
    render(<RemoteCaretFlags editor={editor} />, { wrapper })

    expect(screen.queryByText('Remote User')).toBeNull()

    setRemoteCursor(ydoc.clientID + 1, remoteState('Remote User', '#123456'))

    const flag = screen.getByText('Remote User')
    expect(flag.parentElement?.parentElement).toBe(document.body)
    expect(flag.style.getPropertyValue('--blocks-collab-color')).toBe('#123456')
  })

  it('removes the flag when the remote caret disappears', () => {
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } =
      createHarness()
    render(<RemoteCaretFlags editor={editor} />, { wrapper })

    setRemoteCursor(ydoc.clientID + 1, remoteState('Remote User', '#123456'))
    expect(screen.queryByText('Remote User')).not.toBeNull()

    setRemoteCursor(ydoc.clientID + 1, null)
    expect(screen.queryByText('Remote User')).toBeNull()
  })

  it('prefers a same-document portal container over the body', () => {
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } =
      createHarness()
    const portalContainer = document.createElement('div')
    document.body.append(portalContainer)
    render(
      <RemoteCaretFlags editor={editor} portalContainer={portalContainer} />,
      { wrapper },
    )

    setRemoteCursor(ydoc.clientID + 1, remoteState('Remote User', '#123456'))

    expect(screen.getByText('Remote User').parentElement?.parentElement).toBe(
      portalContainer,
    )
  })

  it('falls back to the editor document body for a foreign portal container', () => {
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } =
      createHarness()
    const foreignContainer = document.implementation
      .createHTMLDocument()
      .createElement('div')
    render(
      <RemoteCaretFlags editor={editor} portalContainer={foreignContainer} />,
      { wrapper },
    )

    setRemoteCursor(ydoc.clientID + 1, remoteState('Remote User', '#123456'))

    expect(screen.getByText('Remote User').parentElement?.parentElement).toBe(
      document.body,
    )
  })

  it('renders one flag per remote client', () => {
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } =
      createHarness()
    render(<RemoteCaretFlags editor={editor} />, { wrapper })

    setRemoteCursor(ydoc.clientID + 1, remoteState('Ada', '#111111'))
    setRemoteCursor(ydoc.clientID + 2, remoteState('Grace', '#222222'))

    expect(screen.queryByText('Ada')).not.toBeNull()
    expect(screen.queryByText('Grace')).not.toBeNull()
  })
})
