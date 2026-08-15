import type { Editor, RawCommands } from '@tiptap/core'
import type {
  CollaborationOptions,
  CollaborationStorage,
} from '@tiptap/extension-collaboration'
import type { EditorState, Plugin } from '@tiptap/pm/state'
import type { UndoManager } from 'yjs'

import { Collaboration } from '@tiptap/extension-collaboration'
import { yUndoPluginKey } from '@tiptap/y-tiptap'

type CollaborationSyncStorage = CollaborationStorage & {
  undoPlugin: Plugin | null
}

function undoManagerOf(state: EditorState) {
  const pluginState = yUndoPluginKey.getState(state) as
    | { undoManager: UndoManager }
    | undefined
  return pluginState?.undoManager
}

const whenAttached =
  (command: RawCommands['undo'] | undefined): RawCommands['undo'] =>
  () =>
  (props) =>
    undoManagerOf(props.state) ? (command?.()(props) ?? false) : false

/** Collaboration with the Yjs undo plugin held back for `syncCollaborationUndo`. */
export const CollaborationSync = Collaboration.extend<
  CollaborationOptions,
  CollaborationSyncStorage
>({
  addStorage() {
    return { isDisabled: false, ...this.parent?.(), undoPlugin: null }
  },

  addProseMirrorPlugins() {
    const plugins = this.parent?.() ?? []
    const undoPlugin = plugins.find(
      (plugin) => plugin.spec.key === yUndoPluginKey,
    )
    this.storage.undoPlugin = undoPlugin ?? null
    return plugins.filter((plugin) => plugin !== undoPlugin)
  },

  addCommands() {
    const parent = this.parent?.()
    return {
      undo: whenAttached(parent?.undo),
      redo: whenAttached(parent?.redo),
    }
  },
})

/**
 * Attaches the Yjs undo manager only while a field is editable.
 */
export function syncCollaborationUndo(editor: Editor) {
  if (editor.isDestroyed) return
  const storage = editor.storage.collaboration as
    | CollaborationSyncStorage
    | undefined
  const undoPlugin = storage?.undoPlugin
  if (!undoPlugin) return
  const { isEditable } = editor
  if (isEditable === Boolean(undoManagerOf(editor.state))) return
  if (isEditable) editor.registerPlugin(undoPlugin)
  else editor.unregisterPlugin(yUndoPluginKey)
}
