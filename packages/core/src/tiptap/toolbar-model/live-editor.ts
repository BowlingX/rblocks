import type { Editor } from '@tiptap/core'

export function liveEditor(editor: Editor | null | undefined) {
  return editor && !editor.isDestroyed ? editor : null
}
