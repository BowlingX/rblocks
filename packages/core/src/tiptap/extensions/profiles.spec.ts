import { createElement, type ReactNode } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'
import type { DecorationSet } from '@tiptap/pm/view'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { renderHook } from '@testing-library/react'
import { Editor } from '@tiptap/core'
import {
  absolutePositionToRelativePosition,
  yCursorPluginKey,
  ySyncPluginKey,
  yUndoPluginKey,
} from '@tiptap/y-tiptap'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { useTiptapExtensions } from './use-tiptap-extensions.js'

type Interaction = 'readonly' | 'editing'

const editors: Editor[] = []

afterEach(() => {
  for (const editor of editors.splice(0)) {
    editor.destroy()
  }
})

function createFragment(text = 'Hello world') {
  const ydoc = new Y.Doc()
  const fragment = ydoc.getXmlFragment('field')
  const paragraph = new Y.XmlElement('paragraph')
  const content = new Y.XmlText()
  content.insert(0, text)
  paragraph.insert(0, [content])
  fragment.push([paragraph])
  return { ydoc, fragment }
}

function fakeAwareness(states: Map<number, Record<string, unknown>>) {
  return {
    setLocalStateField: () => {},
    getLocalState: () => null,
    getStates: () => states,
    on: () => {},
    off: () => {},
  }
}

function createProfileEditor(
  fragment: Y.XmlFragment,
  interaction: Interaction,
  awareness?: ReturnType<typeof fakeAwareness>,
) {
  const wrapper = awareness
    ? ({ children }: { children: ReactNode }) =>
        createElement(
          HocuspocusRoomContext.Provider,
          {
            value: { provider: { awareness } as unknown as HocuspocusProvider },
          },
          children,
        )
    : undefined
  const { result } = renderHook(
    () =>
      useTiptapExtensions({
        fragment,
        slashHint: 'Type / for commands',
        interaction,
      }),
    { wrapper },
  )
  const isEditing = interaction === 'editing'
  const editor = new Editor({
    extensions: result.current,
    editable: isEditing,
    enableInputRules: isEditing,
    enablePasteRules: isEditing,
  })
  editors.push(editor)
  return editor
}

function typeAt(editor: Editor, pos: number, text: string) {
  const handled = editor.view.someProp('handleTextInput', (handler) =>
    handler(editor.view, pos, pos, text, () =>
      editor.state.tr.insertText(text, pos),
    ),
  )
  if (!handled) {
    editor.view.dispatch(editor.state.tr.insertText(text, pos))
  }
}

function afterTransactionHandlerCount(ydoc: Y.Doc) {
  const observers = (
    ydoc as unknown as { _observers: Map<string, Set<unknown>> }
  )._observers
  return observers.get('afterTransaction')?.size ?? 0
}

describe('editor interaction profiles', () => {
  it('produces an identical schema in both profiles', () => {
    const readonly = createProfileEditor(createFragment().fragment, 'readonly')
    const editing = createProfileEditor(createFragment().fragment, 'editing')

    expect(Object.keys(readonly.schema.nodes).toSorted()).toEqual(
      Object.keys(editing.schema.nodes).toSorted(),
    )
    expect(Object.keys(readonly.schema.marks).toSorted()).toEqual(
      Object.keys(editing.schema.marks).toSorted(),
    )
  })

  it('registers materially fewer plugins in the readonly profile', () => {
    const readonly = createProfileEditor(createFragment().fragment, 'readonly')
    const editing = createProfileEditor(createFragment().fragment, 'editing')

    expect(readonly.state.plugins.length).toBeLessThan(
      editing.state.plugins.length,
    )
    expect(readonly.state.plugins.length).toBeLessThan(55)
  })

  it('keeps sync but drops the undo manager in the readonly profile', () => {
    const { ydoc, fragment } = createFragment()
    const handlersBefore = afterTransactionHandlerCount(ydoc)
    const readonly = createProfileEditor(fragment, 'readonly')

    expect(ySyncPluginKey.getState(readonly.state)).toBeDefined()
    expect(yUndoPluginKey.getState(readonly.state)).toBeUndefined()
    expect(afterTransactionHandlerCount(ydoc)).toBe(handlersBefore)

    const editingDoc = createFragment()
    const handlersBeforeEditing = afterTransactionHandlerCount(editingDoc.ydoc)
    const editing = createProfileEditor(editingDoc.fragment, 'editing')

    expect(yUndoPluginKey.getState(editing.state)).toBeDefined()
    expect(afterTransactionHandlerCount(editingDoc.ydoc)).toBeGreaterThan(
      handlersBeforeEditing,
    )
  })

  it('syncs remote fragment edits into a readonly editor', () => {
    const { ydoc, fragment } = createFragment()
    const readonly = createProfileEditor(fragment, 'readonly')

    ydoc.transact(() => {
      const paragraph = new Y.XmlElement('paragraph')
      const content = new Y.XmlText()
      content.insert(0, 'from remote')
      paragraph.insert(0, [content])
      fragment.push([paragraph])
    })

    expect(readonly.getText()).toContain('from remote')
  })

  it.each(['editing', 'readonly'] as const)(
    'renders remote carets in the %s profile',
    (interaction) => {
      const { ydoc, fragment } = createFragment()
      const states = new Map<number, Record<string, unknown>>()
      const editor = createProfileEditor(
        fragment,
        interaction,
        fakeAwareness(states),
      )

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
    },
  )

  it('applies input rules only in the editing profile', () => {
    const editing = createProfileEditor(createFragment().fragment, 'editing')
    typeAt(editing, 1, '#')
    typeAt(editing, 2, '#')
    typeAt(editing, 3, ' ')
    expect(editing.state.doc.firstChild?.type.name).toBe('heading')

    const readonly = createProfileEditor(createFragment().fragment, 'readonly')
    typeAt(readonly, 1, '#')
    typeAt(readonly, 2, '#')
    typeAt(readonly, 3, ' ')
    expect(readonly.state.doc.firstChild?.type.name).toBe('paragraph')
  })
})
