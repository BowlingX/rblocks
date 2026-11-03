import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createEditorStore,
  type DropTarget,
  type EditorStoreApi,
  type HoveredElement,
  type OverlayRect,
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

let store: EditorStoreApi

function subscribeListener() {
  const listener = vi.fn()
  store.subscribe(listener)
  return listener
}

beforeEach(() => {
  store = createEditorStore()
})

describe('setHovered', () => {
  it('notifies once for equal-valued writes and keeps the rect identity', () => {
    const listener = subscribeListener()
    const first = makeHovered()
    store.getState().setHovered(first)
    expect(listener).toHaveBeenCalledTimes(1)
    store.getState().setHovered(makeHovered())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getState().hoveredRect).toBe(first.rect)
  })

  it('notifies with the new rect when the rect value changes', () => {
    const listener = subscribeListener()
    store.getState().setHovered(makeHovered())
    const changed = makeHovered({ rect: makeRect({ top: 99 }) })
    store.getState().setHovered(changed)
    expect(listener).toHaveBeenCalledTimes(2)
    expect(store.getState().hoveredRect).toBe(changed.rect)
  })

  it('reuses the previous rect object when only the nodeId changes', () => {
    const listener = subscribeListener()
    const first = makeHovered()
    store.getState().setHovered(first)
    store.getState().setHovered(makeHovered({ nodeId: 'node-2' }))
    expect(listener).toHaveBeenCalledTimes(2)
    expect(store.getState().hoveredNodeId).toBe('node-2')
    expect(store.getState().hoveredRect).toBe(first.rect)
  })

  it('notifies once for repeated null writes', () => {
    store.getState().setHovered(makeHovered())
    const listener = subscribeListener()
    store.getState().setHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
    store.getState().setHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getState().hoveredRect).toBe(null)
  })

  it('notifies when only the element reference changes', () => {
    const listener = subscribeListener()
    const first = makeHovered()
    store.getState().setHovered(first)
    const otherElement = document.createElement('div')
    store.getState().setHovered(makeHovered({ element: otherElement }))
    expect(listener).toHaveBeenCalledTimes(2)
    expect(store.getState().hoveredElement).toBe(otherElement)
    expect(store.getState().hoveredRect).toBe(first.rect)
  })
})

describe('setDropTarget', () => {
  it('notifies once for equal-valued targets and keeps the target identity', () => {
    const listener = subscribeListener()
    const first = makeDropTarget()
    store.getState().setDropTarget(first)
    expect(listener).toHaveBeenCalledTimes(1)
    store.getState().setDropTarget(makeDropTarget())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getState().dropTarget).toBe(first)
  })

  it('treats undefined and null slotName as equal', () => {
    const listener = subscribeListener()
    store.getState().setDropTarget(makeDropTarget({ slotName: null }))
    expect(listener).toHaveBeenCalledTimes(1)
    store.getState().setDropTarget(makeDropTarget({ slotName: undefined }))
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('notifies on a position change but reuses the equal-valued rect', () => {
    const listener = subscribeListener()
    const first = makeDropTarget()
    store.getState().setDropTarget(first)
    store.getState().setDropTarget(makeDropTarget({ position: 'after' }))
    expect(listener).toHaveBeenCalledTimes(2)
    const next = store.getState().dropTarget!
    expect(next.position).toBe('after')
    expect(next.rect).toBe(first.rect)
  })

  it('skips null writes when the target is already null', () => {
    const listener = subscribeListener()
    store.getState().setDropTarget(null)
    expect(listener).toHaveBeenCalledTimes(0)
    store.getState().setDropTarget(makeDropTarget())
    store.getState().setDropTarget(null)
    expect(listener).toHaveBeenCalledTimes(2)
    store.getState().setDropTarget(null)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('replaces the target when the rect value changes', () => {
    const listener = subscribeListener()
    store.getState().setDropTarget(makeDropTarget())
    const changed = makeDropTarget({ rect: makeRect({ top: 999 }) })
    store.getState().setDropTarget(changed)
    expect(listener).toHaveBeenCalledTimes(2)
    expect(store.getState().dropTarget).toBe(changed)
  })
})

describe('setDragState', () => {
  it('stores the dragged element and clears it on drag end and resets', () => {
    const state = store.getState()
    state.setDragState(true, 'iframe-1', 'node-1', sharedElement)
    expect(store.getState().draggedElement).toBe(sharedElement)
    state.setDragState(false, null, null)
    expect(store.getState().draggedElement).toBe(null)
    state.setDraggedElement(sharedElement)
    expect(store.getState().draggedElement).toBe(sharedElement)
    state.clearInteraction()
    expect(store.getState().draggedElement).toBe(null)
    state.setDraggedElement(sharedElement)
    state.reset()
    expect(store.getState().draggedElement).toBe(null)
  })
})

describe('editor api handles', () => {
  it('bumps editorApiVersion when a handle registers and unregisters', () => {
    const before = store.getState().editorApiVersion
    const unregister = store
      .getState()
      .registerEditorApiHandle('node-1', { ping: () => {} })
    expect(store.getState().editorApiVersion).toBe(before + 1)
    unregister()
    expect(store.getState().editorApiVersion).toBe(before + 2)
  })
})

describe('registerIframe', () => {
  it('returns a removal that drops the frame with its selection and hover', () => {
    const iframeRef = { current: null }
    const unregister = store
      .getState()
      .registerIframe({ id: 'iframe-1', iframeRef })
    store.getState().setHovered(makeHovered())
    store.getState().setSelected({
      iframeId: 'iframe-1',
      nodeId: 'node-1',
      isSymbol: false,
      rect: makeRect(),
    })

    unregister()

    const state = store.getState()
    expect(state.iframes.has('iframe-1')).toBe(false)
    expect(state.selectedIframeId).toBeNull()
    expect(state.hoveredIframeId).toBeNull()
  })

  it('keeps the selection and hover of other frames', () => {
    const unregister = store
      .getState()
      .registerIframe({ id: 'iframe-2', iframeRef: { current: null } })
    store.getState().setHovered(makeHovered())

    unregister()

    expect(store.getState().hoveredIframeId).toBe('iframe-1')
  })
})

describe('selectParent', () => {
  function mountFrame() {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    iframe.contentDocument!.body.innerHTML =
      '<div data-node-id="parent"><p data-node-id="child">Text</p></div>'
    store.getState().setTransformedElementRef({ current: sharedElement })
    const unregister = store
      .getState()
      .registerIframe({ id: 'iframe-1', iframeRef: { current: iframe } })
    return () => {
      unregister()
      iframe.remove()
    }
  }

  it('does nothing without a selected parent', () => {
    store.getState().setSelected({
      iframeId: 'iframe-1',
      nodeId: 'node-1',
      isSymbol: false,
      rect: makeRect(),
    })

    store.getState().selectParent()

    expect(store.getState().selectedNodeId).toBe('node-1')
  })

  it('selects the parent node in the same frame', () => {
    const unmount = mountFrame()
    store.getState().setSelected({
      iframeId: 'iframe-1',
      nodeId: 'child',
      isSymbol: false,
      rect: makeRect(),
      parent: { nodeId: 'parent', rect: makeRect(), element: sharedElement },
    })

    store.getState().selectParent()

    expect(store.getState().selectedNodeId).toBe('parent')
    unmount()
  })
})
