import { CellSelection } from '@tiptap/pm/tables'
import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { appendParagraph } from '#tiptap/__fixtures__/collab-fragment.js'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { buildExtensions } from './extensions.js'
import {
  type AwarenessLike,
  createScopedAwareness,
  sharedSelection,
} from './scoped-collaboration-caret.js'

function makeFakeAwareness() {
  const setLocalStateField = vi.fn<(field: string, value: unknown) => void>()
  const on = vi.fn()
  const off = vi.fn()
  const getStates = vi.fn(() => new Map())
  const awareness = {
    setLocalStateField,
    on,
    off,
    getStates,
  } satisfies AwarenessLike
  return { awareness, setLocalStateField, on, off, getStates }
}

describe('createScopedAwareness', () => {
  it('passes through non-cursor field writes unchanged', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness)

    scoped.setLocalStateField('user', { name: 'Bob', color: '#aabbcc' })

    expect(setLocalStateField).toHaveBeenCalledExactlyOnceWith('user', {
      name: 'Bob',
      color: '#aabbcc',
    })
  })

  it('passes through non-null cursor writes', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness)
    const cursor = { anchor: 1, head: 2 }

    scoped.setLocalStateField('cursor', cursor)

    expect(setLocalStateField).toHaveBeenCalledExactlyOnceWith('cursor', cursor)
  })

  it('passes cursor clears through, which the cursor plugin makes only for its own caret', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const writer = createScopedAwareness(awareness)
    const observer = createScopedAwareness(awareness)

    writer.setLocalStateField('cursor', { anchor: 1, head: 2 })
    observer.setLocalStateField('cursor', null)

    expect(setLocalStateField).toHaveBeenCalledTimes(2)
    expect(setLocalStateField).toHaveBeenNthCalledWith(2, 'cursor', null)
  })

  it('forwards non-change subscriptions with the original handler', () => {
    const { awareness, on, off } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness) as AwarenessLike & {
      on: (event: string, handler: () => void) => void
      off: (event: string, handler: () => void) => void
    }
    const handler = () => {}

    scoped.on('update', handler)
    scoped.off('update', handler)

    expect(on).toHaveBeenCalledExactlyOnceWith('update', handler)
    expect(off).toHaveBeenCalledExactlyOnceWith('update', handler)
  })

  it('registers and removes the same wrapped handler for change events', () => {
    const { awareness, on, off } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness) as AwarenessLike & {
      on: (event: string, handler: () => void) => void
      off: (event: string, handler: () => void) => void
    }
    const handler = () => {}

    scoped.on('change', handler)
    scoped.off('change', handler)

    expect(on).toHaveBeenCalledTimes(1)
    expect(off).toHaveBeenCalledTimes(1)
    const registered = on.mock.calls[0]![1]
    expect(registered).not.toBe(handler)
    expect(off.mock.calls[0]![1]).toBe(registered)
  })

  it('returns non-function properties as-is', () => {
    const target: AwarenessLike = {
      setLocalStateField: () => {},
      clientID: 42,
    }
    const scoped = createScopedAwareness(target)

    expect(scoped['clientID']).toBe(42)
  })
})

type ChangeListener = (change: unknown, origin: unknown) => void

function makeEmittingAwareness(clientID = 7) {
  const listeners = new Map<string, Set<ChangeListener>>()
  const awareness = {
    clientID,
    setLocalStateField: vi.fn(),
    on: (event: string, handler: ChangeListener) => {
      let set = listeners.get(event)
      if (!set) {
        set = new Set()
        listeners.set(event, set)
      }
      set.add(handler)
    },
    off: (event: string, handler: ChangeListener) => {
      listeners.get(event)?.delete(handler)
    },
  } satisfies AwarenessLike
  const emit = (event: string, change: unknown, origin: unknown) => {
    for (const handler of listeners.get(event) ?? []) handler(change, origin)
  }
  const scoped = createScopedAwareness(awareness) as AwarenessLike & {
    on: (event: string, handler: ChangeListener) => void
    off: (event: string, handler: ChangeListener) => void
  }
  return { awareness, scoped, emit }
}

describe('scoped awareness change filtering', () => {
  it('suppresses change events that only concern the local client', () => {
    const { scoped, emit } = makeEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)

    emit('change', { added: [], updated: [7], removed: [] }, 'local')
    emit('change', { added: [7], updated: [], removed: [] }, 'local')
    emit('change', { added: [], updated: [], removed: [7] }, 'pagehide')

    expect(handler).not.toHaveBeenCalled()
  })

  it('forwards change events from remote clients', () => {
    const { scoped, emit } = makeEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)

    const change = { added: [], updated: [12], removed: [] }
    emit('change', change, 'remote')

    expect(handler).toHaveBeenCalledExactlyOnceWith(change, 'remote')
  })

  it('forwards mixed local and remote change events', () => {
    const { scoped, emit } = makeEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)

    emit('change', { added: [], updated: [7, 12], removed: [] }, 'remote')

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('stops forwarding after off', () => {
    const { scoped, emit } = makeEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)
    scoped.off('change', handler)

    emit('change', { added: [], updated: [12], removed: [] }, 'remote')

    expect(handler).not.toHaveBeenCalled()
  })

  it('does not filter non-change events', () => {
    const { scoped, emit } = makeEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('update', handler)

    emit('update', { added: [], updated: [7], removed: [] }, 'local')

    expect(handler).toHaveBeenCalledTimes(1)
  })
})

function makeStatefulEmittingAwareness(clientID = 7, fragment?: Y.XmlFragment) {
  const listeners = new Map<string, Set<ChangeListener>>()
  const states = new Map<number, Record<string, unknown>>()
  const awareness = {
    clientID,
    setLocalStateField: vi.fn(),
    getStates: () => states,
    on: (event: string, handler: ChangeListener) => {
      let set = listeners.get(event)
      if (!set) {
        set = new Set()
        listeners.set(event, set)
      }
      set.add(handler)
    },
    off: (event: string, handler: ChangeListener) => {
      listeners.get(event)?.delete(handler)
    },
  } satisfies AwarenessLike
  const emitUpdated = (clientId: number, origin: unknown = 'remote') => {
    for (const handler of listeners.get('change') ?? []) {
      handler({ added: [], updated: [clientId], removed: [] }, origin)
    }
  }
  const emitRemoved = (clientId: number, origin: unknown = 'remote') => {
    for (const handler of listeners.get('change') ?? []) {
      handler({ added: [], updated: [], removed: [clientId] }, origin)
    }
  }
  const scoped = createScopedAwareness(awareness, fragment) as AwarenessLike & {
    on: (event: string, handler: ChangeListener) => void
    off: (event: string, handler: ChangeListener) => void
  }
  return { scoped, states, emitUpdated, emitRemoved }
}

describe('scoped awareness caret-relevance filtering', () => {
  const caretUser = { name: 'Ada', color: '#111111' }
  const caretCursor = { anchor: 1, head: 1 }

  it('drops remote events where only non-caret fields changed', () => {
    const { scoped, states, emitUpdated } = makeStatefulEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)

    states.set(12, { user: caretUser, cursor: caretCursor, pointer: { x: 1 } })
    emitUpdated(12)
    expect(handler).toHaveBeenCalledTimes(1)

    states.set(12, { user: caretUser, cursor: caretCursor, pointer: { x: 2 } })
    emitUpdated(12)
    states.set(12, { user: caretUser, cursor: caretCursor, pointer: null })
    emitUpdated(12)

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('forwards events when the cursor or user changes', () => {
    const { scoped, states, emitUpdated } = makeStatefulEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)

    states.set(12, { user: caretUser, cursor: caretCursor })
    emitUpdated(12)
    states.set(12, { user: caretUser, cursor: { anchor: 3, head: 3 } })
    emitUpdated(12)
    states.set(12, {
      user: { name: 'Ada', color: '#333333' },
      cursor: { anchor: 3, head: 3 },
    })
    emitUpdated(12)

    expect(handler).toHaveBeenCalledTimes(3)
  })

  it('forwards the removal of a previously seen client', () => {
    const { scoped, states, emitUpdated, emitRemoved } =
      makeStatefulEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)

    states.set(12, { user: caretUser, cursor: caretCursor })
    emitUpdated(12)
    states.delete(12)
    emitRemoved(12)

    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('forwards the removal of a client that never emitted a change event', () => {
    const { scoped, states, emitRemoved } = makeStatefulEmittingAwareness(7)
    states.set(12, { user: caretUser, cursor: caretCursor })
    const handler = vi.fn()
    scoped.on('change', handler)

    states.delete(12)
    emitRemoved(12)

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('drops repeated pointer-only churn from a client without caret fields', () => {
    const { scoped, states, emitUpdated } = makeStatefulEmittingAwareness(7)
    const handler = vi.fn()
    scoped.on('change', handler)

    states.set(12, { pointer: { x: 1 } })
    emitUpdated(12)
    const callsAfterFirstSight = handler.mock.calls.length

    states.set(12, { pointer: { x: 2 } })
    emitUpdated(12)
    states.set(12, { pointer: { x: 3 } })
    emitUpdated(12)

    expect(handler).toHaveBeenCalledTimes(callsAfterFirstSight)
  })
})

describe('scoped awareness fragment filtering', () => {
  const user = { name: 'Ada', color: '#111111' }

  const ydoc = new Y.Doc()
  const own = ydoc.getXmlFragment('own')
  const other = ydoc.getXmlFragment('other')
  const ownText = appendParagraph(own, 'hello world')
  const otherText = appendParagraph(other, 'hello world')

  function cursorIn(text: Y.XmlText, index: number) {
    const anchor = Y.relativePositionToJSON(
      Y.createRelativePositionFromTypeIndex(text, index),
    )
    return { anchor, head: anchor }
  }

  it('forwards caret moves into, within and out of its fragment', () => {
    const { scoped, states, emitUpdated } = makeStatefulEmittingAwareness(
      7,
      own,
    )
    const handler = vi.fn()
    scoped.on('change', handler)

    states.set(12, { user, cursor: cursorIn(otherText, 1) })
    emitUpdated(12)
    states.set(12, { user, cursor: cursorIn(ownText, 1) })
    emitUpdated(12)
    states.set(12, { user, cursor: cursorIn(ownText, 2) })
    emitUpdated(12)
    states.set(12, { user, cursor: cursorIn(otherText, 3) })
    emitUpdated(12)
    states.set(12, { user, cursor: cursorIn(otherText, 4) })
    emitUpdated(12)

    expect(handler).toHaveBeenCalledTimes(4)
  })
})

describe('sharedSelection', () => {
  function openTable() {
    const editor = new DisposableEditor({
      element: document.createElement('div'),
      extensions: buildExtensions({}),
      content: pm.doc(pm.table(['Day', 'Distance'], ['Monday', ''])),
    })
    const cells: number[] = []
    editor.state.doc.descendants(({ type }, position) => {
      if (type.name.startsWith('tableCell') || type.name === 'tableHeader') {
        cells.push(position)
      }
    })
    const share = (from: number, to = from) => {
      const { doc } = editor.state
      const selection = CellSelection.create(doc, cells[from]!, cells[to])
      return sharedSelection({ selection })
    }
    return { editor, share }
  }

  it('is the text of a selected cell', () => {
    const { editor, share } = openTable()
    using _ = editor
    const { from, to, $head } = share(2)
    expect(editor.state.doc.textBetween(from, to)).toBe('Monday')
    expect($head.parent.isTextblock).toBe(true)
  })

  it('is a caret in an empty cell, the last of several', () => {
    const { editor, share } = openTable()
    using _ = editor
    const { empty, $head } = share(0, 3)
    expect(empty).toBe(true)
    expect($head.parent.isTextblock).toBe(true)
  })
})
