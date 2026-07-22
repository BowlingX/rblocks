import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import type { Selection } from '@tiptap/pm/state'

import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export interface PlaceholderTexts {
  slashHint?: string | null
  placeholder?: string | null
}

function caretInsideNode(selection: Selection, offset: number, node: Node) {
  if (!selection.empty) return false
  return (
    selection.anchor >= offset + 1 &&
    selection.anchor <= offset + node.nodeSize - 1
  )
}

function placeholderText(
  editor: Editor,
  texts: PlaceholderTexts,
  offset: number,
  node: Node,
  selection: Selection,
): string {
  const emptyText = texts.placeholder ?? ''
  if (!editor.isFocused) {
    if (offset === 0 && editor.isEmpty) return emptyText
    return ''
  }
  if (!caretInsideNode(selection, offset, node)) return ''
  if (texts.slashHint != null) return texts.slashHint
  return editor.isEmpty ? emptyText : ''
}

function placeholderDecorations(
  editor: Editor,
  texts: PlaceholderTexts,
): DecorationSet | null {
  const { doc, selection } = editor.state
  const decorations: Decoration[] = []

  doc.forEach((node, offset) => {
    if (!node.isTextblock || node.content.size > 0) return
    decorations.push(
      Decoration.node(offset, offset + node.nodeSize, {
        class: 'is-empty',
        'data-placeholder': placeholderText(
          editor,
          texts,
          offset,
          node,
          selection,
        ),
      }),
    )
  })

  return decorations.length > 0 ? DecorationSet.create(doc, decorations) : null
}

export function createPlaceholderExtension(texts: PlaceholderTexts) {
  return Extension.create({
    name: 'placeholder',

    addProseMirrorPlugins() {
      const { editor } = this
      return [
        new Plugin({
          key: new PluginKey('placeholder'),
          props: {
            decorations: () =>
              editor.isEditable ? placeholderDecorations(editor, texts) : null,
          },
        }),
      ]
    },
  })
}
