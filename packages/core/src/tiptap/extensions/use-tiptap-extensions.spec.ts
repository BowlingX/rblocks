import type { Editor } from '@tiptap/core'
import type { DecorationSet } from '@tiptap/pm/view'

import { renderHook } from '@testing-library/react'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import {
  absolutePositionToRelativePosition,
  yCursorPluginKey,
  ySyncPluginKey,
  yUndoPluginKey,
} from '@tiptap/y-tiptap'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import type { RichTextAssetsMeta } from '#schema'

import {
  appendAssetNode,
  createRichTextFragment,
  fakeAwareness,
  roomWrapper,
} from '#tiptap/__fixtures__/collab-fragment.js'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'

import { ASSET_NODE_NAME } from './asset-attrs.js'
import { useTiptapExtensions } from './use-tiptap-extensions.js'

interface FieldEditorOptions {
  awareness?: unknown
  assets?: RichTextAssetsMeta
  element?: HTMLElement
}

function createFieldEditor(
  fragment: Y.XmlFragment,
  { awareness, assets, element }: FieldEditorOptions = {},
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
  const editor = new DisposableEditor({
    extensions: result.current,
    editable: false,
    ...(element && { element }),
  })
  return editor
}

/** An awareness with only the local client, enough for y-tiptap's cursor plugin. */
function localAwareness(ydoc: Y.Doc) {
  let local: Record<string, unknown> | null = {}
  const listeners = new Set<(change: unknown, origin: unknown) => void>()
  const emit = () => {
    const change = { added: [], updated: [ydoc.clientID], removed: [] }
    for (const listener of listeners) listener(change, 'local')
  }
  return {
    clientID: ydoc.clientID,
    doc: ydoc,
    getLocalState: () => local,
    setLocalState(state: Record<string, unknown> | null) {
      local = state
      emit()
    },
    setLocalStateField(field: string, value: unknown) {
      local = { ...local, [field]: value }
      emit()
    },
    getStates: () => new Map(local ? [[ydoc.clientID, local]] : []),
    on: (
      _event: string,
      listener: (change: unknown, origin: unknown) => void,
    ) => listeners.add(listener),
    off: (
      _event: string,
      listener: (change: unknown, origin: unknown) => void,
    ) => listeners.delete(listener),
  }
}

function mountedElement() {
  const element = document.createElement('div')
  document.body.append(element)
  return element
}

function hasAssetNodeView(
  fragment: Y.XmlFragment,
  assets?: RichTextAssetsMeta,
) {
  const { extensionManager } = createFieldEditor(fragment, { assets })
  return ASSET_NODE_NAME in extensionManager.nodeViews
}

function afterTransactionHandlers(ydoc: Y.Doc) {
  const observers = (
    ydoc as unknown as { _observers: Map<string, Set<unknown>> }
  )._observers
  return observers.get('afterTransaction') ?? new Set()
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
    using editor = createFieldEditor(fragment)
    const dom = editor.view.dom

    editor.setEditable(true)
    editor.setEditable(false)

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
    using editor = createFieldEditor(fragment)
    const handlersBefore = afterTransactionHandlers(ydoc).size

    expect(ySyncPluginKey.getState(editor.state)).toBeDefined()
    expect(yUndoPluginKey.getState(editor.state)).toBeUndefined()

    editor.setEditable(true)
    const attached = yUndoPluginKey.getState(editor.state)
    const undoHandler = attached?.undoManager.afterTransactionHandler

    expect(attached).toBeDefined()
    expect(afterTransactionHandlers(ydoc).has(undoHandler)).toBe(true)
    expect(afterTransactionHandlers(ydoc).size).toBeGreaterThan(handlersBefore)

    expect(yUndoPluginKey.getState(editor.state)).toBe(attached)

    editor.setEditable(false)

    expect(yUndoPluginKey.getState(editor.state)).toBeUndefined()
    expect(afterTransactionHandlers(ydoc).has(undoHandler)).toBe(false)
    expect(afterTransactionHandlers(ydoc).size).toBe(handlersBefore)
  })

  it('reports no undo while the undo manager is detached', () => {
    using editor = createFieldEditor(createRichTextFragment().fragment)

    expect(editor.commands.undo()).toBe(false)
    expect(editor.commands.redo()).toBe(false)
  })

  it('survives a later plugin registration', () => {
    const { fragment } = createRichTextFragment()
    using editor = createFieldEditor(fragment)
    editor.setEditable(true)

    editor.registerPlugin(new Plugin({ key: new PluginKey('probe') }))

    editor.commands.insertContentAt(6, ' edited')
    stopCapturing(editor)

    expect(editor.commands.undo()).toBe(true)
    expect(editor.getText()).toBe('Hello world')
  })

  it('binds the undo shortcut to the collaborative undo manager', () => {
    const { fragment } = createRichTextFragment()
    using editor = createFieldEditor(fragment)
    editor.setEditable(true)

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

  it('attaches paste rules only while the field is active', () => {
    using editor = createFieldEditor(createRichTextFragment().fragment)
    const hasPasteRules = () =>
      editor.state.plugins.some((plugin) =>
        Boolean(plugin.props.handleDOMEvents?.paste),
      )

    expect(hasPasteRules()).toBe(false)

    editor.setEditable(true)
    expect(hasPasteRules()).toBe(true)

    editor.setEditable(false)
    expect(hasPasteRules()).toBe(false)
  })

  it('autolinks only while the editor is editable', () => {
    const linkMarksIn = (editor: Editor) => {
      const names: string[] = []
      editor.state.doc.descendants((node) => {
        for (const mark of node.marks) names.push(mark.type.name)
      })
      return names
    }

    using inactive = createFieldEditor(
      createRichTextFragment('start ').fragment,
    )
    inactive.commands.insertContentAt(7, 'https://example.com ')
    expect(linkMarksIn(inactive)).not.toContain('link')

    using active = createFieldEditor(createRichTextFragment('start ').fragment)
    active.setEditable(true)
    active.commands.insertContentAt(7, 'https://example.com ')
    expect(linkMarksIn(active)).toContain('link')
  })

  it('syncs remote fragment edits into an inactive editor', () => {
    const { ydoc, fragment } = createRichTextFragment()
    using editor = createFieldEditor(fragment)

    ydoc.transact(() => {
      const paragraph = new Y.XmlElement('paragraph')
      const content = new Y.XmlText()
      content.insert(0, 'from remote')
      paragraph.insert(0, [content])
      fragment.push([paragraph])
    })

    expect(editor.getText()).toContain('from remote')
  })

  it("keeps the focused editor's caret while another editor of the field updates", () => {
    const { ydoc, fragment } = createRichTextFragment()
    const awareness = localAwareness(ydoc)
    using focused = createFieldEditor(fragment, {
      awareness,
      element: mountedElement(),
    })
    using other = createFieldEditor(fragment, {
      awareness,
      element: mountedElement(),
    })
    focused.setEditable(true)
    focused.view.focus()
    focused.commands.setTextSelection(3)
    const caret = awareness.getLocalState()?.['cursor']

    expect(caret).toBeTruthy()

    other.view.dispatch(other.state.tr.setMeta('probe', true))

    expect(awareness.getLocalState()?.['cursor']).toBe(caret)
  })

  it('renders remote carets in an inactive editor', () => {
    const { ydoc, fragment } = createRichTextFragment()
    const states = new Map<number, Record<string, unknown>>()
    using editor = createFieldEditor(fragment, {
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
