import { describe, expect, it } from 'vitest'

import { createTreeStore } from '../tree-store.js'

describe('createTreeStore', () => {
  it('toggles one node and leaves the previous set as it was', () => {
    const store = createTreeStore(['a', 'b'])
    const before = store.getState().expandedIds

    store.getState().toggleExpanded('a')
    expect([...store.getState().expandedIds]).toEqual(['b'])

    store.getState().toggleExpanded('a')
    expect([...store.getState().expandedIds]).toEqual(['b', 'a'])
    expect([...before]).toEqual(['a', 'b'])
  })

  it('focuses the node it selects', () => {
    const store = createTreeStore()
    store.getState().setSelectedId('a')
    expect(store.getState()).toMatchObject({ selectedId: 'a', focusedId: 'a' })

    store.getState().setFocusedId('b')
    expect(store.getState()).toMatchObject({ selectedId: 'a', focusedId: 'b' })
  })

  it('resets to an empty state and keeps its actions', () => {
    const store = createTreeStore(['a'])
    const { reset, setDragging, setEditingId, setFilterText } = store.getState()
    setDragging(true, 'a')
    setEditingId('a')
    setFilterText('text')
    expect(store.getState()).toMatchObject({
      isDragging: true,
      draggedId: 'a',
      editingId: 'a',
      filterText: 'text',
    })

    reset()
    expect(store.getState()).toMatchObject({
      expandedIds: new Set(),
      isDragging: false,
      draggedId: null,
      editingId: null,
      filterText: '',
      reset,
    })
  })
})
