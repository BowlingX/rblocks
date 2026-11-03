import { expect, it, vi } from 'vitest'

import {
  createSelectionStore,
  hoveredNodeId,
  pruneSelection,
  selectionAfterHit,
  selectNodes,
  setHover,
} from './selection-store.js'

it('selects the hit, or toggles it in the selection when extending', () => {
  expect(selectionAfterHit(['a'], 'b', false)).toEqual(['b'])
  expect(selectionAfterHit(['a'], null, false)).toEqual([])
  expect(selectionAfterHit(['a'], 'b', true)).toEqual(['a', 'b'])
  expect(selectionAfterHit(['a', 'b'], 'a', true)).toEqual(['b'])
  const current = ['a']
  expect(selectionAfterHit(current, null, true)).toBe(current)
})

it('selects each node once and only notifies on a change', () => {
  const store = createSelectionStore()
  const listener = vi.fn()
  store.subscribe(listener)
  selectNodes(store, ['a', 'b', 'a'])
  selectNodes(store, ['a', 'b'])
  expect(store.getState().nodeIds).toEqual(['a', 'b'])
  expect(listener).toHaveBeenCalledOnce()
})

it('hovers native highlights over the pointer, and the pointer only while hover is on', () => {
  const store = createSelectionStore()
  setHover(store, { pointerNodeId: 'p' })
  expect(hoveredNodeId(store.getState())).toBe('p')
  setHover(store, { hoverEnabled: false })
  expect(hoveredNodeId(store.getState())).toBeNull()
  setHover(store, { highlightNodeId: 'h' })
  expect(hoveredNodeId(store.getState())).toBe('h')
})

it('prunes removed nodes from the selection and the hover', () => {
  const store = createSelectionStore()
  selectNodes(store, ['a', 'gone'])
  setHover(store, { pointerNodeId: 'gone', highlightNodeId: 'a' })
  const listener = vi.fn()
  store.subscribe(listener)
  pruneSelection(store, (nodeId) => nodeId !== 'gone')
  expect(store.getState()).toMatchObject({
    nodeIds: ['a'],
    pointerNodeId: null,
    highlightNodeId: 'a',
  })
  listener.mockClear()
  pruneSelection(store, () => true)
  expect(listener).not.toHaveBeenCalled()
})
