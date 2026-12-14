import { getRenderedScale } from '@rblocks/core/ui/canvas'

import type { Point } from '#protocol'

import type { CanvasStore } from './canvas-store.js'

import { passiveListeners, pointOf } from './passive-listeners.js'

const HOVERING = new Set(['mouse', 'pen'])

/** Calls `onPointer` with a mouse's or pen's point over `root` in client coordinates as it moves, and with null once it left; returns the stop. */
export function followPointer(
  root: HTMLElement,
  onPointer: (point: Point | null) => void,
) {
  const { on, stop } = passiveListeners(root)
  on('pointermove', (event) => {
    if (HOVERING.has(event.pointerType)) onPointer(pointOf(event))
  })
  on('pointerleave', (event) => {
    if (HOVERING.has(event.pointerType)) onPointer(null)
  })
  return stop
}

/** Calls `onPointer` with a mouse's or pen's point inside `iframe` in the page's client coordinates as it moves; the document of a frame edited in place takes these events. Returns the stop. */
export function followFramePointer(
  iframe: HTMLIFrameElement | null,
  onPointer: (point: Point) => void,
) {
  const frameDocument = iframe?.contentDocument
  if (!iframe || !frameDocument) return () => {}
  const { on, stop } = passiveListeners(frameDocument)
  on('pointermove', (event) => {
    if (!HOVERING.has(event.pointerType)) return
    const box = iframe.getBoundingClientRect()
    const scale = getRenderedScale(iframe, box)
    onPointer({
      x: box.left + event.clientX * scale,
      y: box.top + event.clientY * scale,
    })
  })
  return stop
}

/** Calls `moved` whenever the canvas moves under a resting pointer: the page scrolled or zoomed, the world followed native's camera or a frame moved; returns the stop. */
export function followMoves(store: CanvasStore, moved: () => void) {
  const controller = new AbortController()
  const options = { passive: true, signal: controller.signal }
  window.addEventListener('scroll', moved, options)
  window.visualViewport?.addEventListener('scroll', moved, options)
  window.visualViewport?.addEventListener('resize', moved, options)
  const stopCanvas = store.subscribe(moved)
  return () => {
    controller.abort()
    stopCanvas()
  }
}
