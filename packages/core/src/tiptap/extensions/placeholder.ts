import { Placeholder } from '@tiptap/extensions'

export interface PlaceholderTexts {
  slashHint?: string | null
  placeholder?: string | null
}

export function createPlaceholderExtension({
  slashHint,
  placeholder,
}: PlaceholderTexts) {
  return Placeholder.configure({
    showOnlyCurrent: false,
    placeholder: ({ editor, pos, hasAnchor }) => {
      if (editor.isFocused) {
        if (!hasAnchor || !editor.state.selection.empty) return ''
        return slashHint ?? (editor.isEmpty ? (placeholder ?? '') : '')
      }
      return pos === 0 && editor.isEmpty ? (placeholder ?? '') : ''
    },
  })
}
