import type { UndoManager } from 'yjs'

import { Extension } from '@tiptap/core'
import { yUndoPluginKey } from '@tiptap/y-tiptap'

export const CollaborationUndoCleanup = Extension.create({
  name: 'collaborationUndoCleanup',

  onDestroy() {
    const pluginState = yUndoPluginKey.getState(this.editor.state) as
      | { undoManager?: UndoManager }
      | undefined
    pluginState?.undoManager?.clear()
  },
})
