import type { Editor } from '@tiptap/core'

/** Runs `attach` on the view's DOM once it is mounted and again after every remount; the result detaches. */
export function onEditorView(
  editor: Editor,
  attach: (dom: HTMLElement) => () => void,
) {
  let detach: (() => void) | null = null
  const run = () => {
    detach?.()
    detach = editor.isDestroyed ? null : attach(editor.view.dom)
  }
  run()
  editor.on('mount', run)
  return () => {
    editor.off('mount', run)
    detach?.()
  }
}
