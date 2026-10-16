import type { Editor } from '@tiptap/core'

import { expect, it } from 'vitest'
import * as Y from 'yjs'

import { appendAssetNode } from '#tiptap/__fixtures__/collab-fragment.js'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'

import { CollaborationSync } from '../extensions/collaboration-sync.js'
import { buildExtensions } from '../extensions/extensions.js'
import {
  type FragmentMapping,
  PrebuiltFragmentDoc,
} from '../extensions/prebuilt-fragment-doc.js'
import { editTarget, writeEdit } from './edit-image-target.js'

/** The same image placed twice, the dialog opened on the second placement. */
function openOnSecondCopy() {
  const ydoc = new Y.Doc()
  const fragment = ydoc.getXmlFragment('field')
  appendAssetNode(fragment)
  appendAssetNode(fragment)
  const mapping: FragmentMapping = new Map()
  const editor = new DisposableEditor({
    extensions: [
      ...buildExtensions(),
      PrebuiltFragmentDoc.configure({ fragment, mapping }),
      CollaborationSync.configure({ fragment, ySyncOptions: { mapping } }),
    ],
  })
  editor.commands.setNodeSelection(1)
  const target = editTarget(editor)!
  return { fragment, editor, target }
}

function alts(editor: Editor) {
  return (editor.getJSON().content ?? []).flatMap((node) =>
    node.type === 'paragraph' ? [] : [node.attrs?.['alt'] ?? null],
  )
}

it('applies to the placement the dialog opened on after content was inserted before it', () => {
  const { fragment, editor, target } = openOnSecondCopy()
  using _ = editor

  fragment.doc!.transact(() =>
    fragment.insert(0, [new Y.XmlElement('paragraph')]),
  )
  writeEdit(editor, target, { ...target.value, alt: 'Mine' })

  expect(alts(editor)).toEqual([null, 'Mine'])
})

it('drops the edit once a collaborator removed the placement', () => {
  const { fragment, editor, target } = openOnSecondCopy()
  using _ = editor

  fragment.doc!.transact(() => fragment.delete(1, 1))
  writeEdit(editor, target, { ...target.value, alt: 'Mine' })

  expect(alts(editor)).toEqual([null])
})
