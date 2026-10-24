import { act, render, screen } from '@testing-library/react'
import { renderHook } from '@testing-library/react'
import { yCursorPluginKey } from '@tiptap/y-tiptap'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  createRichTextFragment,
  fakeAwareness,
  roomWrapper,
} from '#tiptap/__fixtures__/collab-fragment.js'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'

import { RemoteCaretFlags } from './remote-caret-flags.js'
import { useTiptapExtensions } from './use-tiptap-extensions.js'

type RemoteState = { user?: { name: string; color: string }; cursor?: unknown }

function createHarness() {
  const { ydoc, fragment, content: text } = createRichTextFragment()
  const states = new Map<number, RemoteState>()
  const wrapper = roomWrapper(fakeAwareness(states))

  const { result } = renderHook(() => useTiptapExtensions({ fragment }), {
    wrapper,
  })
  const editor = new DisposableEditor({
    extensions: result.current,
    editable: false,
  })

  const setRemoteCursor = (clientId: number, state: RemoteState | null) => {
    if (state) states.set(clientId, state)
    else states.delete(clientId)
    act(() => {
      editor.view.dispatch(
        editor.state.tr.setMeta(yCursorPluginKey, { awarenessUpdated: true }),
      )
    })
  }

  const remoteState = (name: string, color: string) => ({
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

  return {
    ydoc,
    editor,
    wrapper,
    setRemoteCursor,
    remoteState,
    [Symbol.dispose]: () => editor[Symbol.dispose](),
  }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('RemoteCaretFlags', () => {
  it('portals a name flag into the document body for a remote caret', () => {
    using harness = createHarness()
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } = harness
    render(<RemoteCaretFlags editor={editor} />, { wrapper })

    expect(screen.queryByText('Remote User')).toBeNull()

    setRemoteCursor(ydoc.clientID + 1, remoteState('Remote User', '#123456'))

    const flag = screen.getByText('Remote User')
    expect(flag.parentElement?.parentElement).toBe(document.body)
    expect(flag.style.getPropertyValue('--blocks-collab-color')).toBe('#123456')
  })

  it('removes the flag when the remote caret disappears', () => {
    using harness = createHarness()
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } = harness
    render(<RemoteCaretFlags editor={editor} />, { wrapper })

    setRemoteCursor(ydoc.clientID + 1, remoteState('Remote User', '#123456'))
    expect(screen.queryByText('Remote User')).not.toBeNull()

    setRemoteCursor(ydoc.clientID + 1, null)
    expect(screen.queryByText('Remote User')).toBeNull()
  })

  it('prefers a same-document portal container over the body', () => {
    using harness = createHarness()
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } = harness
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
    using harness = createHarness()
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } = harness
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
    using harness = createHarness()
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } = harness
    render(<RemoteCaretFlags editor={editor} />, { wrapper })

    setRemoteCursor(ydoc.clientID + 1, remoteState('Ada', '#111111'))
    setRemoteCursor(ydoc.clientID + 2, remoteState('Grace', '#222222'))

    expect(screen.queryByText('Ada')).not.toBeNull()
    expect(screen.queryByText('Grace')).not.toBeNull()
  })
})

describe('RemoteCaretFlags with invalid peer users', () => {
  it('renders no flag for a color that is not a 6-digit hex value', () => {
    using harness = createHarness()
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } = harness
    render(<RemoteCaretFlags editor={editor} />, { wrapper })

    setRemoteCursor(
      ydoc.clientID + 1,
      remoteState('Mallory', '#000; background-image: url(https://x)'),
    )

    expect(screen.queryByText('Mallory')).toBeNull()
    expect(document.body.innerHTML).not.toContain('background-image')
  })

  it('ignores a user whose name is not a string instead of crashing', () => {
    using harness = createHarness()
    const { ydoc, editor, wrapper, setRemoteCursor, remoteState } = harness
    render(<RemoteCaretFlags editor={editor} />, { wrapper })
    const state = remoteState('ignored', '#123456')
    state.user = { name: {} as unknown as string, color: '#123456' }

    expect(() => setRemoteCursor(ydoc.clientID + 1, state)).not.toThrow()
    expect(
      document.body.querySelectorAll('[style*="--blocks-collab-color"]'),
    ).toHaveLength(0)
  })
})
