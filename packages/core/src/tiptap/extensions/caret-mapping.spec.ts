import { renderHook } from '@testing-library/react'
import { yCursorPluginKey } from '@tiptap/y-tiptap'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  createRichTextFragment,
  fakeAwareness,
  roomWrapper,
  sharedPosition,
} from '#tiptap/__fixtures__/collab-fragment.js'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'

import { useTiptapExtensions } from './use-tiptap-extensions.js'

/** An editor where Ada shares `cursor`, with the own caret at `caret`. */
function openWith(
  fragment: Y.XmlFragment,
  cursor: Record<'anchor' | 'head', unknown>,
  caret: number,
) {
  const ada = { user: { name: 'Ada', color: '#111111' }, cursor }
  const { result } = renderHook(() => useTiptapExtensions({ fragment }), {
    wrapper: roomWrapper(fakeAwareness(new Map([[2, ada]]))),
  })
  const editor = new DisposableEditor({ extensions: result.current })
  editor.commands.setTextSelection(caret + 1)
  return editor
}

/** On "koko" where Ada selects from `anchor` to `head`. */
function openBesideAda(anchor: number, head: number, caret: number) {
  const { fragment, content } = createRichTextFragment('koko')
  const cursor = {
    anchor: sharedPosition(content, anchor, -1),
    head: sharedPosition(content, head, -1),
  }
  return openWith(fragment, cursor, caret)
}

function type(editor: DisposableEditor, text: string) {
  for (const character of text) {
    editor.view.dispatch(editor.state.tr.insertText(character))
  }
}

function adaIn({ state }: DisposableEditor) {
  const shown = yCursorPluginKey.getState(state)?.find() ?? []
  const caret = shown.find(({ from, to }) => from === to)
  const selection = shown.find(({ from, to }) => from !== to)
  return {
    textBefore: caret && state.doc.textBetween(0, caret.from),
    selected: selection && state.doc.textBetween(selection.from, selection.to),
  }
}

describe("someone else's caret", () => {
  it('stays when text is typed at it', () => {
    using editor = openBesideAda(4, 4, 4)
    expect(adaIn(editor).textBefore).toBe('koko')
    type(editor, 'kok')
    expect(editor.getText()).toBe('kokokok')
    expect(adaIn(editor).textBefore).toBe('koko')
  })

  it('keeps its selection when text is typed at the end of it', () => {
    using editor = openBesideAda(0, 4, 4)
    type(editor, 'kok')
    expect(adaIn(editor)).toEqual({ textBefore: 'koko', selected: 'koko' })
  })

  it('goes after text typed on its empty line, as the next update has it', () => {
    const fragment = new Y.Doc().getXmlFragment('field')
    const line = new Y.XmlElement('paragraph')
    fragment.push([line])
    const shared = sharedPosition(line, 0)
    using editor = openWith(fragment, { anchor: shared, head: shared }, 0)
    type(editor, 'x')
    expect(adaIn(editor).textBefore).toBe('x')
    const updated = editor.state.tr.setMeta(yCursorPluginKey, {
      awarenessUpdated: true,
    })
    editor.view.dispatch(updated)
    expect(adaIn(editor).textBefore).toBe('x')
  })

  it('moves along with text typed before it', () => {
    using editor = openBesideAda(4, 4, 2)
    type(editor, 'x')
    expect(adaIn(editor).textBefore).toBe('koxko')
  })

  it.each([
    { side: 'before', from: 2, to: 3, textBefore: 'k' },
    { side: 'after', from: 3, to: 4, textBefore: 'ko' },
  ])(
    'stays when the character $side it is deleted',
    ({ from, to, textBefore }) => {
      using editor = openBesideAda(2, 2, 2)
      editor.view.dispatch(editor.state.tr.delete(from, to))
      expect(adaIn(editor).textBefore).toBe(textBefore)
    },
  )
})
