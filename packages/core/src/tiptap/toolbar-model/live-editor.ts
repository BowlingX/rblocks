import type { Editor, TiptapEditorHTMLElement } from '@tiptap/core'

export function liveEditor(editor: Editor | null | undefined) {
  return editor && !editor.isDestroyed ? editor : null
}

/** The live editor mounted inside `container`; null where none is. */
export function liveEditorIn(container: ParentNode) {
  return liveEditor(
    container.querySelector<TiptapEditorHTMLElement>('.ProseMirror')?.editor,
  )
}
