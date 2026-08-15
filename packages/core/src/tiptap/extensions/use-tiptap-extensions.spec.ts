import type { DecorationSet } from '@tiptap/pm/view'

import { renderHook } from '@testing-library/react'
import { Editor } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import {
  absolutePositionToRelativePosition,
  yCursorPluginKey,
  ySyncPluginKey,
  yUndoPluginKey,
} from '@tiptap/y-tiptap'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import type { RichTextAssetsMeta } from '#schema'

import {
  appendAssetNode,
  createRichTextFragment,
  fakeAwareness,
  roomWrapper,
} from '#tiptap/__fixtures__/collab-fragment.js'

import { ASSET_NODE_NAME } from './asset-node.js'
import { syncCollaborationUndo } from './collaboration-sync.js'
import { useTiptapExtensions } from './use-tiptap-extensions.js'

const editors: Editor[] = []

afterEach(() => {
  for (const editor of editors.splice(0)) {
    editor.destroy()
  }
})

interface FieldEditorOptions {
  awareness?: ReturnType<typeof fakeAwareness>
  assets?: RichTextAssetsMeta
}

function createFieldEditor(
  fragment: Y.XmlFragment,
  { awareness, assets }: FieldEditorOptions = {},
) {
  const wrapper = awareness ? roomWrapper(awareness) : undefined
  const { result } = renderHook(
    () =>
      useTiptapExtensions({
        fragment,
        assets,
        slashHint: 'Type / for commands',
      }),
    { wrapper },
  )
  const editor = new Editor({ extensions: result.current, editable: false })
  editors.push(editor)
  return editor
}

function hasAssetNodeView(
  fragment: Y.XmlFragment,
  assets?: RichTextAssetsMeta,
) {
  const { extensionManager } = createFieldEditor(fragment, { assets })
  return ASSET_NODE_NAME in extensionManager.nodeViews
}

function afterTransactionHandlerCount(ydoc: Y.Doc) {
  const observers = (
    ydoc as unknown as { _observers: Map<string, Set<unknown>> }
  )._observers
  return observers.get('afterTransaction')?.size ?? 0
}

function stopCapturing(editor: Editor) {
  const pluginState = yUndoPluginKey.getState(editor.state) as
    | { undoManager: { stopCapturing: () => void } }
    | undefined
  pluginState?.undoManager.stopCapturing()
}

describe('field editor extensions', () => {
  it('keeps the same editor and dom node across an activation toggle', () => {
    const { fragment } = createRichTextFragment()
    const editor = createFieldEditor(fragment)
    const dom = editor.view.dom

    editor.setEditable(true)
    syncCollaborationUndo(editor)
    editor.setEditable(false)
    syncCollaborationUndo(editor)

    expect(editor.isDestroyed).toBe(false)
    expect(editor.view.dom).toBe(dom)
    expect(editor.getText()).toContain('Hello world')
  })

  it('registers a node view only for fields that can hold an asset', () => {
    const assets: RichTextAssetsMeta = { image: {} }

    expect(hasAssetNodeView(createRichTextFragment().fragment)).toBe(false)
    expect(hasAssetNodeView(createRichTextFragment().fragment, assets)).toBe(
      true,
    )

    const legacy = createRichTextFragment().fragment
    appendAssetNode(legacy)
    expect(hasAssetNodeView(legacy)).toBe(true)
  })

  it('attaches the undo manager only while the field is active', () => {
    const { ydoc, fragment } = createRichTextFragment()
    const handlersBefore = afterTransactionHandlerCount(ydoc)
    const editor = createFieldEditor(fragment)

    expect(ySyncPluginKey.getState(editor.state)).toBeDefined()
    expect(yUndoPluginKey.getState(editor.state)).toBeUndefined()
    expect(afterTransactionHandlerCount(ydoc)).toBe(handlersBefore)

    editor.setEditable(true)
    syncCollaborationUndo(editor)
    const attached = yUndoPluginKey.getState(editor.state)

    expect(attached).toBeDefined()
    expect(afterTransactionHandlerCount(ydoc)).toBeGreaterThan(handlersBefore)

    syncCollaborationUndo(editor)

    expect(yUndoPluginKey.getState(editor.state)).toBe(attached)

    editor.setEditable(false)
    syncCollaborationUndo(editor)

    expect(yUndoPluginKey.getState(editor.state)).toBeUndefined()
    expect(afterTransactionHandlerCount(ydoc)).toBe(handlersBefore)
  })

  it('reports no undo while the undo manager is detached', () => {
    const editor = createFieldEditor(createRichTextFragment().fragment)

    expect(editor.commands.undo()).toBe(false)
    expect(editor.commands.redo()).toBe(false)
  })

  it('survives a later plugin registration', () => {
    const { fragment } = createRichTextFragment()
    const editor = createFieldEditor(fragment)
    editor.setEditable(true)
    syncCollaborationUndo(editor)

    editor.registerPlugin(new Plugin({ key: new PluginKey('probe') }))

    editor.commands.insertContentAt(6, ' edited')
    stopCapturing(editor)

    expect(editor.commands.undo()).toBe(true)
    expect(editor.getText()).toBe('Hello world')
  })

  it('binds the undo shortcut to the collaborative undo manager', () => {
    const { fragment } = createRichTextFragment()
    const editor = createFieldEditor(fragment)
    editor.setEditable(true)
    syncCollaborationUndo(editor)

    editor.commands.insertContentAt(6, ' edited')
    stopCapturing(editor)
    expect(editor.getText()).toBe('Hello edited world')

    const handled = editor.view.someProp('handleKeyDown', (onKeyDown) =>
      onKeyDown(
        editor.view,
        new KeyboardEvent('keydown', {
          key: 'z',
          code: 'KeyZ',
          keyCode: 90,
          ctrlKey: true,
        }),
      ),
    )

    expect(handled).toBe(true)
    expect(editor.getText()).toBe('Hello world')
  })

  it('autolinks only while the editor is editable', () => {
    const linkMarksIn = (editor: Editor) => {
      const names: string[] = []
      editor.state.doc.descendants((node) => {
        for (const mark of node.marks) names.push(mark.type.name)
      })
      return names
    }

    const inactive = createFieldEditor(
      createRichTextFragment('start ').fragment,
    )
    inactive.commands.insertContentAt(7, 'https://example.com ')
    expect(linkMarksIn(inactive)).not.toContain('link')

    const active = createFieldEditor(createRichTextFragment('start ').fragment)
    active.setEditable(true)
    active.commands.insertContentAt(7, 'https://example.com ')
    expect(linkMarksIn(active)).toContain('link')
  })

  it('syncs remote fragment edits into an inactive editor', () => {
    const { ydoc, fragment } = createRichTextFragment()
    const editor = createFieldEditor(fragment)

    ydoc.transact(() => {
      const paragraph = new Y.XmlElement('paragraph')
      const content = new Y.XmlText()
      content.insert(0, 'from remote')
      paragraph.insert(0, [content])
      fragment.push([paragraph])
    })

    expect(editor.getText()).toContain('from remote')
  })

  it('renders remote carets in an inactive editor', () => {
    const { ydoc, fragment } = createRichTextFragment()
    const states = new Map<number, Record<string, unknown>>()
    const editor = createFieldEditor(fragment, {
      awareness: fakeAwareness(states),
    })

    const { binding } = ySyncPluginKey.getState(editor.state) as {
      binding: {
        mapping: Parameters<typeof absolutePositionToRelativePosition>[2]
      }
    }
    const mapping = binding.mapping
    states.set(ydoc.clientID + 1, {
      user: { name: 'Remote', color: '#ff0000' },
      cursor: {
        anchor: Y.relativePositionToJSON(
          absolutePositionToRelativePosition(1, fragment, mapping),
        ),
        head: Y.relativePositionToJSON(
          absolutePositionToRelativePosition(4, fragment, mapping),
        ),
      },
    })
    editor.view.dispatch(
      editor.state.tr.setMeta(yCursorPluginKey, { awarenessUpdated: true }),
    )

    const decorations = (
      yCursorPluginKey.getState(editor.state) as DecorationSet
    ).find()
    expect(decorations).toHaveLength(2)
  })
})
