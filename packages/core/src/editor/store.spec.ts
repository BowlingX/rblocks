import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  type DropTarget,
  type HoveredElement,
  type OverlayRect,
  useEditorStore,
} from './store.js'

function makeRect(overrides: Partial<OverlayRect> = {}): OverlayRect {
  return { top: 10, left: 20, width: 100, height: 50, ...overrides }
}

function makeHovered(overrides: Partial<HoveredElement> = {}): HoveredElement {
  return {
    iframeId: 'iframe-1',
    nodeId: 'node-1',
    rect: makeRect(),
    element: sharedElement,
    isSymbol: false,
    ...overrides,
  }
}

function makeDropTarget(overrides: Partial<DropTarget> = {}): DropTarget {
  return {
    iframeId: 'iframe-1',
    nodeId: 'node-1',
    position: 'before',
    direction: 'vertical',
    rect: makeRect(),
    ...overrides,
  }
}

const sharedElement = document.createElement('div')

let unsubscribe: (() => void) | null = null

function subscribeListener() {
  const listener = vi.fn()
  unsubscribe = useEditorStore.subscribe(listener)
  return listener
}

beforeEach(() => {
  useEditorStore.getState().reset()
})

afterEach(() => {
  unsubscribe?.()
  unsubscribe = null
})

describe('setHovered', () => {
  it('notifies once for equal-valued writes and keeps the rect identity', () => {
    const listener = subscribeListener()
    const first = makeHovered()
    useEditorStore.getState().setHovered(first)
    expect(listener).toHaveBeenCalledTimes(1)
    useEditorStore.getState().setHovered(makeHovered())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(useEditorStore.getState().hoveredRect).toBe(first.rect)
  })

  it('notifies with the new rect when the rect value changes', () => {
    const listener = subscribeListener()
    useEditorStore.getState().setHovered(makeHovered())
    const changed = makeHovered({ rect: makeRect({ top: 99 }) })
    useEditorStore.getState().setHovered(changed)
    expect(listener).toHaveBeenCalledTimes(2)
    expect(useEditorStore.getState().hoveredRect).toBe(changed.rect)
  })

  it('reuses the previous rect object when only the nodeId changes', () => {
    const listener = subscribeListener()
    const first = makeHovered()
    useEditorStore.getState().setHovered(first)
    useEditorStore.getState().setHovered(makeHovered({ nodeId: 'node-2' }))
    expect(listener).toHaveBeenCalledTimes(2)
    expect(useEditorStore.getState().hoveredNodeId).toBe('node-2')
    expect(useEditorStore.getState().hoveredRect).toBe(first.rect)
  })

  it('notifies once for repeated null writes', () => {
    useEditorStore.getState().setHovered(makeHovered())
    const listener = subscribeListener()
    useEditorStore.getState().setHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
    useEditorStore.getState().setHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(useEditorStore.getState().hoveredRect).toBe(null)
  })

  it('notifies when only the element reference changes', () => {
    const listener = subscribeListener()
    const first = makeHovered()
    useEditorStore.getState().setHovered(first)
    const otherElement = document.createElement('div')
    useEditorStore.getState().setHovered(makeHovered({ element: otherElement }))
    expect(listener).toHaveBeenCalledTimes(2)
    expect(useEditorStore.getState().hoveredElement).toBe(otherElement)
    expect(useEditorStore.getState().hoveredRect).toBe(first.rect)
  })
})

describe('setDropTarget', () => {
  it('notifies once for equal-valued targets and keeps the target identity', () => {
    const listener = subscribeListener()
    const first = makeDropTarget()
    useEditorStore.getState().setDropTarget(first)
    expect(listener).toHaveBeenCalledTimes(1)
    useEditorStore.getState().setDropTarget(makeDropTarget())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(useEditorStore.getState().dropTarget).toBe(first)
  })

  it('treats undefined and null slotName as equal', () => {
    const listener = subscribeListener()
    useEditorStore.getState().setDropTarget(makeDropTarget({ slotName: null }))
    expect(listener).toHaveBeenCalledTimes(1)
    useEditorStore
      .getState()
      .setDropTarget(makeDropTarget({ slotName: undefined }))
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('notifies on a position change but reuses the equal-valued rect', () => {
    const listener = subscribeListener()
    const first = makeDropTarget()
    useEditorStore.getState().setDropTarget(first)
    useEditorStore
      .getState()
      .setDropTarget(makeDropTarget({ position: 'after' }))
    expect(listener).toHaveBeenCalledTimes(2)
    const next = useEditorStore.getState().dropTarget!
    expect(next.position).toBe('after')
    expect(next.rect).toBe(first.rect)
  })

  it('skips null writes when the target is already null', () => {
    const listener = subscribeListener()
    useEditorStore.getState().setDropTarget(null)
    expect(listener).toHaveBeenCalledTimes(0)
    useEditorStore.getState().setDropTarget(makeDropTarget())
    useEditorStore.getState().setDropTarget(null)
    expect(listener).toHaveBeenCalledTimes(2)
    useEditorStore.getState().setDropTarget(null)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('replaces the target when the rect value changes', () => {
    const listener = subscribeListener()
    useEditorStore.getState().setDropTarget(makeDropTarget())
    const changed = makeDropTarget({ rect: makeRect({ top: 999 }) })
    useEditorStore.getState().setDropTarget(changed)
    expect(listener).toHaveBeenCalledTimes(2)
    expect(useEditorStore.getState().dropTarget).toBe(changed)
  })
})

describe('setDragState', () => {
  it('stores the dragged element and clears it on drag end and resets', () => {
    const state = useEditorStore.getState()
    state.setDragState(true, 'iframe-1', 'node-1', sharedElement)
    expect(useEditorStore.getState().draggedElement).toBe(sharedElement)
    state.setDragState(false, null, null)
    expect(useEditorStore.getState().draggedElement).toBe(null)
    state.setDraggedElement(sharedElement)
    expect(useEditorStore.getState().draggedElement).toBe(sharedElement)
    state.clearInteraction()
    expect(useEditorStore.getState().draggedElement).toBe(null)
    state.setDraggedElement(sharedElement)
    state.reset()
    expect(useEditorStore.getState().draggedElement).toBe(null)
  })
})
