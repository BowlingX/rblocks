import { describe, expect, it } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { buildExtensions } from './extensions.js'
import { showSelectedAssetCaption } from './selected-asset-node.js'

const PHOTO = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'

function createEditor() {
  return new DisposableEditor({
    extensions: buildExtensions(),
    content: pm.doc(pm.p('Hello'), pm.asset(PHOTO)),
  })
}

function captionOf(editor: DisposableEditor) {
  return editor.state.doc.lastChild?.attrs['caption']
}

describe('showSelectedAssetCaption', () => {
  it('hides the caption of the selected asset and lets it inherit again', () => {
    using editor = createEditor()
    editor.commands.setNodeSelection(7)
    expect(showSelectedAssetCaption(editor, false)).toBe(true)
    expect(captionOf(editor)).toBe(false)
    expect(showSelectedAssetCaption(editor, true)).toBe(true)
    expect(captionOf(editor)).toBeNull()
  })

  it('refuses while no asset is selected or no editor is there', () => {
    using editor = createEditor()
    editor.commands.setTextSelection(2)
    expect(showSelectedAssetCaption(editor, false)).toBe(false)
    expect(captionOf(editor)).toBeNull()
    expect(showSelectedAssetCaption(null, false)).toBe(false)
  })
})
