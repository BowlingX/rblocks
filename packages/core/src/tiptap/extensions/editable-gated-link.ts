import { Link } from '@tiptap/extension-link'
import { Plugin } from '@tiptap/pm/state'

/**
 * Autolink runs as an `appendTransaction`, so ungated it scans the document on
 * every remote Yjs update and lets read-only fields write link marks. Gating
 * the whole hook rather than `shouldAutoLink` also skips that scan.
 */
export const EditableGatedLink = Link.extend({
  addProseMirrorPlugins() {
    const { editor } = this
    return (this.parent?.() ?? []).map((plugin) => {
      const { appendTransaction } = plugin.spec
      if (!appendTransaction) return plugin
      return new Plugin({
        ...plugin.spec,
        appendTransaction: (...args) =>
          editor.isEditable ? appendTransaction(...args) : undefined,
      })
    })
  },
})
