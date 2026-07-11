import type { Editor } from '@tiptap/core'

export interface RichtextMenuKeys {
  bubble: string
  slash: string
}

export function richtextMenuKeys(scope: string): RichtextMenuKeys {
  return {
    bubble: `richtext-bubble-${scope}`,
    slash: `richtext-slash-${scope}`,
  }
}

export function dispatchMenuMeta(
  editor: Editor,
  keys: RichtextMenuKeys,
  action: 'hide' | 'updatePosition',
) {
  editor.view.dispatch(
    editor.state.tr.setMeta(keys.bubble, action).setMeta(keys.slash, action),
  )
}
