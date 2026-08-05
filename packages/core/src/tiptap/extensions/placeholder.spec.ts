import { Editor, type JSONContent } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'

import { ASSET_NODE_NAME } from './asset-node.js'
import { buildExtensions } from './extensions.js'
import {
  type PlaceholderTexts,
  createPlaceholderExtension,
} from './placeholder.js'

const SLASH_HINT = 'Write, type / for commands'
const PLACEHOLDER = 'Start writing'

const contentWithAsset: JSONContent = {
  type: 'doc',
  content: [
    { type: 'paragraph' },
    {
      type: ASSET_NODE_NAME,
      attrs: {
        id: 'a1b2c3d4-1234-4abc-8def-1234567890ab',
        kind: 'image',
        width: 800,
        height: 500,
        thumbhash: 'h',
      },
    },
  ],
}

const emptyContent: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
}

const twoEmptyParagraphs: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }, { type: 'paragraph' }],
}

const BOTH_TEXTS: PlaceholderTexts = {
  slashHint: SLASH_HINT,
  placeholder: PLACEHOLDER,
}

const editors: Editor[] = []

afterEach(() => {
  for (const editor of editors.splice(0)) {
    editor.destroy()
  }
})

function createEditor(
  content: JSONContent,
  texts: PlaceholderTexts = BOTH_TEXTS,
) {
  const editor = new Editor({
    extensions: [...buildExtensions(), createPlaceholderExtension(texts)],
    content,
  })
  editors.push(editor)
  return editor
}

function setFocused(editor: Editor, focused: boolean) {
  editor.isFocused = focused
  editor.view.dispatch(editor.state.tr.setMeta(focused ? 'focus' : 'blur', {}))
}

function visibleTexts(editor: Editor) {
  return [
    ...editor.view.dom.querySelectorAll<HTMLElement>('[data-placeholder]'),
  ]
    .map((el) => el.dataset['placeholder'])
    .filter(Boolean)
}

describe('createPlaceholderExtension', () => {
  it('shows the slash hint for a caret on an empty line while focused', () => {
    const editor = createEditor(contentWithAsset)
    setFocused(editor, true)
    editor.commands.setTextSelection(1)
    expect(visibleTexts(editor)).toEqual([SLASH_HINT])
  })

  it('hides the slash hint when the editor loses focus', () => {
    const editor = createEditor(contentWithAsset)
    setFocused(editor, true)
    editor.commands.setTextSelection(1)
    setFocused(editor, false)
    expect(visibleTexts(editor)).toEqual([])
  })

  it('shows the configured placeholder on an empty unfocused editor', () => {
    const editor = createEditor(emptyContent)
    expect(visibleTexts(editor)).toEqual([PLACEHOLDER])
  })

  it('shows nothing on an empty unfocused editor without a configured placeholder', () => {
    const editor = createEditor(emptyContent, { slashHint: SLASH_HINT })
    expect(visibleTexts(editor)).toEqual([])
  })

  it('swaps the placeholder for the slash hint on focus', () => {
    const editor = createEditor(emptyContent)
    setFocused(editor, true)
    editor.commands.setTextSelection(1)
    expect(visibleTexts(editor)).toEqual([SLASH_HINT])
  })

  it('falls back to the placeholder on a focused empty editor without slash commands', () => {
    const editor = createEditor(emptyContent, { placeholder: PLACEHOLDER })
    setFocused(editor, true)
    editor.commands.setTextSelection(1)
    expect(visibleTexts(editor)).toEqual([PLACEHOLDER])
  })

  it('shows only the caret line hint when focused with several empty lines', () => {
    const editor = createEditor(twoEmptyParagraphs)
    setFocused(editor, true)
    editor.commands.setTextSelection(3)
    expect(visibleTexts(editor)).toEqual([SLASH_HINT])
  })

  it('hides the slash hint while a block node is selected', () => {
    const editor = createEditor(contentWithAsset)
    setFocused(editor, true)
    editor.commands.setNodeSelection(2)
    expect(visibleTexts(editor)).toEqual([])
  })
})
