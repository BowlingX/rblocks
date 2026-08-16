import type { Editor } from '@tiptap/core'

import { yXmlFragmentToProseMirrorRootNode } from '@tiptap/y-tiptap'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'

import { CollaborationSync } from './collaboration-sync.js'
import { buildExtensions } from './extensions.js'
import {
  type FragmentMapping,
  PrebuiltFragmentDoc,
} from './prebuilt-fragment-doc.js'

function appendParagraph(fragment: Y.XmlFragment, text: string) {
  const paragraph = new Y.XmlElement('paragraph')
  const content = new Y.XmlText()
  content.insert(0, text)
  paragraph.insert(0, [content])
  fragment.push([paragraph])
}

function createFragmentDoc(texts: string[]) {
  const ydoc = new Y.Doc()
  const fragment = ydoc.getXmlFragment('field')
  ydoc.transact(() => {
    for (const text of texts) appendParagraph(fragment, text)
  })
  return { ydoc, fragment }
}

function fragmentJson(fragment: Y.XmlFragment, editor: Editor) {
  return yXmlFragmentToProseMirrorRootNode(fragment, editor.schema).toJSON()
}

function paragraphJson(text: string) {
  return {
    type: 'paragraph',
    attrs: { textAlign: null },
    content: [{ type: 'text', text }],
  }
}

function createCollaborativeEditor(fragment: Y.XmlFragment) {
  const mapping: FragmentMapping = new Map()
  let transactions = 0
  const editor = new DisposableEditor({
    extensions: [
      ...buildExtensions(),
      PrebuiltFragmentDoc.configure({ fragment, mapping }),
      CollaborationSync.configure({ fragment, ySyncOptions: { mapping } }),
    ],
    onTransaction: () => {
      transactions += 1
    },
  })
  return {
    editor,
    mapping,
    transactionCount: () => transactions,
    [Symbol.dispose]: () => editor[Symbol.dispose](),
  }
}

describe('PrebuiltFragmentDoc', () => {
  it('renders the fragment content without a creation transaction', () => {
    const { fragment } = createFragmentDoc(['first', 'second'])
    using collab = createCollaborativeEditor(fragment)
    const { editor, mapping, transactionCount } = collab

    expect(editor.getJSON()).toEqual({
      type: 'doc',
      content: [paragraphJson('first'), paragraphJson('second')],
    })
    expect(transactionCount()).toBe(0)
    expect(mapping.size).toBeGreaterThan(0)
  })

  it('dispatches a full rerender transaction without a prebuilt mapping', () => {
    const { fragment } = createFragmentDoc(['first'])
    let transactions = 0
    using editor = new DisposableEditor({
      extensions: [
        ...buildExtensions(),
        CollaborationSync.configure({ fragment }),
      ],
      onTransaction: () => {
        transactions += 1
      },
    })

    expect(editor.getJSON()).toEqual({
      type: 'doc',
      content: [paragraphJson('first')],
    })
    expect(transactions).toBeGreaterThan(0)
  })

  it('syncs later fragment edits into the editor', () => {
    const { ydoc, fragment } = createFragmentDoc(['first'])
    using collab = createCollaborativeEditor(fragment)
    const { editor } = collab

    ydoc.transact(() => {
      appendParagraph(fragment, 'from remote')
    })

    expect(editor.getJSON()).toEqual({
      type: 'doc',
      content: [paragraphJson('first'), paragraphJson('from remote')],
    })
  })

  it('keeps the schema-filled empty paragraph for an empty fragment', () => {
    const ydoc = new Y.Doc()
    const fragment = ydoc.getXmlFragment('field')
    using collab = createCollaborativeEditor(fragment)
    const { editor, transactionCount } = collab

    expect(editor.getJSON()).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph', attrs: { textAlign: null } }],
    })
    expect(() => editor.state.doc.check()).not.toThrow()
    expect(transactionCount()).toBe(0)

    editor.commands.insertContentAt(1, 'hello')
    expect(fragmentJson(fragment, editor)).toEqual({
      type: 'doc',
      content: [paragraphJson('hello')],
    })
  })

  it('syncs remote edits into an editor created on an empty fragment', () => {
    const ydoc = new Y.Doc()
    const fragment = ydoc.getXmlFragment('field')
    using collab = createCollaborativeEditor(fragment)
    const { editor } = collab

    ydoc.transact(() => {
      appendParagraph(fragment, 'late arrival')
    })

    expect(editor.getJSON()).toEqual({
      type: 'doc',
      content: [paragraphJson('late arrival')],
    })
  })

  it('writes local editor edits back into the fragment', () => {
    const { fragment } = createFragmentDoc(['first'])
    using collab = createCollaborativeEditor(fragment)
    const { editor } = collab

    editor.commands.insertContentAt(6, ' edited')

    expect(fragmentJson(fragment, editor)).toEqual({
      type: 'doc',
      content: [paragraphJson('first edited')],
    })
  })
})
