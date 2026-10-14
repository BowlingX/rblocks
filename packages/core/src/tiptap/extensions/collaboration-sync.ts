import type {
  CollaborationOptions,
  CollaborationStorage,
} from '@tiptap/extension-collaboration'
import type { EditorView } from '@tiptap/pm/view'
import type { UndoManager } from 'yjs'

import {
  type Editor,
  type EditorOptions,
  getExtensionField,
  getSchemaTypeByName,
  isExtensionRulesEnabled,
  type PasteRule,
  pasteRulesPlugin,
  type RawCommands,
  sortExtensions,
} from '@tiptap/core'
import { Collaboration } from '@tiptap/extension-collaboration'
import { type EditorState, Plugin } from '@tiptap/pm/state'
import { ySyncPluginKey, yUndoPluginKey } from '@tiptap/y-tiptap'

type CollaborationSyncStorage = CollaborationStorage & {
  undoPlugin: Plugin | null
  pasteRulePlugins: Plugin[] | null
  pasteRulesOption: EditorOptions['enablePasteRules']
  editingAttached: boolean
}

interface SyncBinding {
  prosemirrorView: EditorView | null
  beforeAllTransactions: () => void
  mux: (fn: () => void) => void
}

// Runs for every binding on the room doc per transaction; only focused or editable views restore a selection.
function gateSelectionSnapshot(binding: SyncBinding) {
  const snapshot = binding.beforeAllTransactions
  binding.beforeAllTransactions = () => {
    const view = binding.prosemirrorView
    if (view && (view.editable || view.hasFocus())) snapshot()
  }
}

// y-tiptap writes a doc equal to the empty default only once an update showed it other content; a prebuilt
// doc never does before the first edit, so it sees the starting doc once here with the write muted.
function primeInitialContent(binding: SyncBinding, update: () => void) {
  const { mux } = binding
  binding.mux = () => {}
  try {
    update()
  } finally {
    binding.mux = mux
  }
}

// y-tiptap writes to Yjs on every view update, fanning out to all bindings; skip updates without a doc change.
function withDocChangeGatedSync(plugin: Plugin) {
  const createView = plugin.spec.view
  if (!createView) return plugin
  let isGated = false
  return new Plugin({
    ...plugin.spec,
    view(view) {
      const { binding } = ySyncPluginKey.getState(view.state) as {
        binding: SyncBinding
      }
      if (!isGated) {
        gateSelectionSnapshot(binding)
        isGated = true
      }
      const pluginView = createView(view)
      primeInitialContent(binding, () => pluginView.update?.(view, view.state))
      return {
        ...pluginView,
        update(updatedView, prevState) {
          if (updatedView.state.doc !== prevState.doc) {
            pluginView.update?.(updatedView, prevState)
          }
        },
      }
    },
  })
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

function buildPasteRulePlugins(
  editor: Editor,
  enabled: EditorOptions['enablePasteRules'],
) {
  const extensions = sortExtensions(
    editor.extensionManager.extensions.toReversed(),
  )
  const rules = extensions
    .filter((extension) => isExtensionRulesEnabled(extension, enabled))
    .flatMap(
      (extension) =>
        getExtensionField<() => PasteRule[]>(extension, 'addPasteRules', {
          name: extension.name,
          options: extension.options,
          storage:
            editor.storage[extension.name as keyof typeof editor.storage],
          editor,
          type: getSchemaTypeByName(extension.name, editor.schema),
        })?.() ?? [],
    )
  return pasteRulesPlugin({ editor, rules })
}

// Paste rules add window listeners per rule and editor, so they are attached with the undo manager only while editable.
function syncEditingPlugins(editor: Editor, storage: CollaborationSyncStorage) {
  const { isEditable } = editor
  if (editor.isDestroyed || storage.editingAttached === isEditable) return
  storage.editingAttached = isEditable
  if (isEditable) {
    storage.pasteRulePlugins ??= buildPasteRulePlugins(
      editor,
      storage.pasteRulesOption,
    )
  }
  const editingPlugins = [
    storage.undoPlugin,
    ...(storage.pasteRulePlugins ?? []),
  ].filter((plugin) => plugin !== null)
  if (editingPlugins.length === 0) return
  const editingSet = new Set(editingPlugins)
  const base = editor.state.plugins.filter((plugin) => !editingSet.has(plugin))
  editor.view.updateState(
    editor.state.reconfigure({
      plugins: isEditable ? [...base, ...editingPlugins] : base,
    }),
  )
}

/** Collaboration that attaches the Yjs undo manager and paste rules only while the editor is editable, in one reconfigure that keeps the rendered DOM. */
export const CollaborationSync = Collaboration.extend<
  CollaborationOptions,
  CollaborationSyncStorage
>({
  addStorage() {
    return {
      isDisabled: false,
      ...this.parent?.(),
      undoPlugin: null,
      pasteRulePlugins: null,
      pasteRulesOption: false,
      editingAttached: false,
    }
  },

  onBeforeCreate(event) {
    this.parent?.(event)
    this.storage.pasteRulesOption = this.editor.options.enablePasteRules
    this.editor.options.enablePasteRules = false
  },

  onCreate(event) {
    this.parent?.(event)
    syncEditingPlugins(this.editor, this.storage)
  },

  onUpdate() {
    syncEditingPlugins(this.editor, this.storage)
  },

  addProseMirrorPlugins() {
    const plugins = this.parent?.() ?? []
    const undoPlugin = plugins.find(
      (plugin) => plugin.spec.key === yUndoPluginKey,
    )
    this.storage.undoPlugin = undoPlugin ?? null
    return plugins
      .filter((plugin) => plugin !== undoPlugin)
      .map((plugin) =>
        plugin.spec.key === ySyncPluginKey
          ? withDocChangeGatedSync(plugin)
          : plugin,
      )
  },

  addCommands() {
    const parent = this.parent?.()
    return {
      undo: whenAttached(parent?.undo),
      redo: whenAttached(parent?.redo),
    }
  },
})
