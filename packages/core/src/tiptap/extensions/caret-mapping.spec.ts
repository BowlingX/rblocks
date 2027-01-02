import { yCursorPluginKey } from '@tiptap/y-tiptap'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  createRichTextFragment,
  fakeAwareness,
} from '#tiptap/__fixtures__/collab-fragment.js'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'

import { CollaborationSync } from './collaboration-sync.js'
import { buildExtensions } from './extensions.js'
import { PrebuiltFragmentDoc } from './prebuilt-fragment-doc.js'
import { ScopedCollaborationCaret } from './scoped-collaboration-caret.js'

/** An editor on "koko" where Ada selects from `anchor` to `head`, with the own caret at `caret`. */
function openBesideAda(anchor: number, head: number, caret: number) {
  const { fragment, content } = createRichTextFragment('koko')
  const shared = (index: number) =>
    Y.relativePositionToJSON(
      Y.createRelativePositionFromTypeIndex(content, index, -1),
    )
  const ada = {
    user: { name: 'Ada', color: '#111111' },
    cursor: { anchor: shared(anchor), head: shared(head) },
  }
  const mapping = new Map()
  const editor = new DisposableEditor({
    element: document.createElement('div'),
    extensions: [
      ...buildExtensions({ undoRedo: false }),
      PrebuiltFragmentDoc.configure({ fragment, mapping }),
      CollaborationSync.configure({ fragment, ySyncOptions: { mapping } }),
      ScopedCollaborationCaret.configure({
        provider: { awareness: fakeAwareness(new Map([[2, ada]])) },
        fragment,
        render: () => document.createElement('span'),
        selectionRender: () => ({ class: 'selection' }),
      }),
    ],
  })
  editor.commands.setTextSelection(caret + 1)
  return editor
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
