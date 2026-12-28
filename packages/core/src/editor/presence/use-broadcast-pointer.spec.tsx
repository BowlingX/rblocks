import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import type { PresenceAwareness } from './pointer-presence.js'

import { getActiveEditorStore } from '../editor-store-context.js'
import { getActiveRichTextEditingStore } from '../richtext/richtext-store-context.js'
import { clearCanvas, showFrame } from './__tests__/frames.js'
import { useBroadcastPointer } from './use-broadcast-pointer.js'

const ROOT = { key: 'root', id: undefined }

const at = (x: number, y: number) => ({
  frame: 1024,
  node: null,
  x,
  y,
  doc: 'root',
})

function makeAwareness() {
  const calls: [string, unknown][] = []
  const awareness = {
    clientID: 1,
    getLocalState: () => ({}),
    setLocalState: () => {},
    setLocalStateField: (field: string, value: unknown) => {
      calls.push([field, value])
    },
    getStates: () => new Map(),
    on: () => {},
    off: () => {},
  } satisfies PresenceAwareness
  return { awareness, calls }
}

function movePointer(target: EventTarget, clientX: number, clientY: number) {
  target.dispatchEvent(
    new MouseEvent('pointermove', { bubbles: true, clientX, clientY }),
  )
}

describe('useBroadcastPointer', () => {
  let canvas: HTMLDivElement
  let canvasChild: HTMLDivElement
  let content: HTMLDivElement

  beforeEach(() => {
    vi.useFakeTimers()
    canvas = document.createElement('div')
    canvasChild = document.createElement('div')
    canvas.append(canvasChild)
    content = document.createElement('div')
    document.body.append(canvas, content)
    getActiveEditorStore().getState().setCanvasElement(canvas)
    getActiveEditorStore()
      .getState()
      .setTransformedElementRef({ current: content })
    showFrame('page-1', { left: 0, top: 0, width: 1024, height: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
    clearCanvas()
    getActiveRichTextEditingStore().getState().stopEditing()
    Reflect.deleteProperty(document, 'elementFromPoint')
  })

  it('publishes where a pointer over the canvas is in the nearest frame', () => {
    const { awareness, calls } = makeAwareness()
    renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      movePointer(canvasChild, 100, 50)
    })

    expect(calls).toEqual([['pointer', at(100, 50)]])
  })

  it('publishes null when the pointer moves outside the canvas', () => {
    const { awareness, calls } = makeAwareness()
    renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      movePointer(canvasChild, 100, 50)
      movePointer(document.body, 500, 500)
    })

    expect(calls.at(-1)).toEqual(['pointer', null])
  })

  it('does not publish null without a prior publish', () => {
    const { awareness, calls } = makeAwareness()
    renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      movePointer(document.body, 500, 500)
      window.dispatchEvent(new Event('blur'))
    })

    expect(calls).toEqual([])
  })

  it('treats canvas-floating overlays as canvas', () => {
    const overlay = document.createElement('div')
    overlay.dataset['canvasOverlay'] = 'true'
    const overlayChild = document.createElement('button')
    overlay.append(overlayChild)
    document.body.append(overlay)

    const { awareness, calls } = makeAwareness()
    renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      movePointer(overlayChild, 30, 40)
    })

    expect(calls).toEqual([['pointer', at(30, 40)]])
  })

  it('cancels a scheduled trailing publish when clearing', () => {
    const { awareness, calls } = makeAwareness()
    renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      movePointer(canvasChild, 100, 50)
      movePointer(canvasChild, 110, 60)
      window.dispatchEvent(new Event('blur'))
      vi.advanceTimersByTime(200)
    })

    expect(calls.at(-1)).toEqual(['pointer', null])
    expect(calls).toHaveLength(2)
  })

  it('publishes null on unmount', () => {
    const { awareness, calls } = makeAwareness()
    const { unmount } = renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      movePointer(canvasChild, 100, 50)
    })
    unmount()

    expect(calls.at(-1)).toEqual(['pointer', null])
  })

  it('republishes from the last pointer position when a canvas transform ends', () => {
    const { awareness, calls } = makeAwareness()
    renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      movePointer(canvasChild, 10, 20)
    })
    getActiveEditorStore().getState().setLastPointerPosition({ x: 60, y: 70 })
    Object.assign(document, {
      elementFromPoint: vi.fn().mockReturnValue(canvasChild),
    })

    act(() => {
      getActiveEditorStore().getState().setIsCanvasTransforming(true)
      getActiveEditorStore().getState().setIsCanvasTransforming(false)
      vi.advanceTimersByTime(50)
    })

    expect(calls.at(-1)).toEqual(['pointer', at(60, 70)])
  })

  it('does not resurrect a cleared pointer on transform end', () => {
    const { awareness, calls } = makeAwareness()
    renderHook(() => useBroadcastPointer(awareness, ROOT))

    getActiveEditorStore().getState().setLastPointerPosition({ x: 100, y: 50 })
    Object.assign(document, {
      elementFromPoint: vi.fn().mockReturnValue(canvasChild),
    })

    act(() => {
      movePointer(canvasChild, 100, 50)
      window.dispatchEvent(new Event('blur'))
    })

    act(() => {
      getActiveEditorStore().getState().setIsCanvasTransforming(true)
      getActiveEditorStore().getState().setIsCanvasTransforming(false)
      vi.advanceTimersByTime(100)
    })

    expect(calls.at(-1)).toEqual(['pointer', null])
  })

  it('publishes translated coordinates from an interactive iframe', () => {
    const iframe = getActiveEditorStore().getState().iframes.get('page-1')!
      .iframeRef.current!
    const { awareness, calls } = makeAwareness()
    const { rerender } = renderHook(() => useBroadcastPointer(awareness, ROOT))

    act(() => {
      getActiveRichTextEditingStore()
        .getState()
        .startEditing({
          iframeId: 'page-1',
          nodeId: 'node-1',
          fieldPath: 'field',
          fragment: new Y.Doc().getXmlFragment('field'),
        })
    })
    rerender()

    const iframeDocument = iframe.contentDocument!
    act(() => {
      iframeDocument.dispatchEvent(
        new MouseEvent('pointermove', {
          bubbles: true,
          clientX: 20,
          clientY: 30,
        }),
      )
    })

    expect(calls.at(-1)).toEqual(['pointer', at(20, 30)])
  })
})
