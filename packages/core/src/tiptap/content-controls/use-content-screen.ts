'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'

import type { Editor } from '@tiptap/core'

import { isEqual } from 'es-toolkit'

import { observeLayout } from '#tiptap/blocks'
import { onEditorView } from '#tiptap/extensions/on-editor-view.js'
import { getRenderedScale } from '#ui/canvas'

import type { Box, Point } from './box.js'

import {
  type ContentScreen,
  measureScreen,
  unselected,
} from './content-screen.js'
import {
  type ContentHover,
  type ControlMetrics,
  hoverAt,
  metricsFor,
  NO_HOVER,
} from './place-controls.js'

export interface ContentLayout {
  readonly screen: ContentScreen
  readonly metrics: ControlMetrics
  readonly hover: ContentHover
  readonly bounds: Box | null
  /** What the content is drawn at. */
  readonly scale: number
}

interface ScreenOptions {
  /** Whether a + stands beside blocks. */
  readonly showsInsert: boolean
  /** Keeps the controls inside the layer's parent, which clips them. */
  readonly isClipped: boolean
  /** False while the editor's selection brings up no controls. */
  readonly isActive: boolean
  /** Whether the controls stay as they are, whatever the pointer does. */
  readonly isHeld: boolean
  /** Measures anew when it changes. */
  readonly revision: unknown
}

/** The frame the editor is in, as seen from a layer outside it; none before its view is mounted. */
export function frameBetween(editor: Editor, layer: HTMLElement | null) {
  if (!layer || editor.isDestroyed) return null
  const { ownerDocument } = editor.view.dom
  if (layer.ownerDocument === ownerDocument) return null
  return ownerDocument.defaultView?.frameElement as HTMLElement | null
}

/** The layer's scale and where the editor's document starts in it. */
function placeOf(editor: Editor, layer: HTMLElement) {
  const frame = frameBetween(editor, layer)
  const scale = getRenderedScale(frame)
  const { left, top } = layer.getBoundingClientRect()
  const document = frame?.getBoundingClientRect()
  return {
    scale,
    origin: {
      x: ((document?.left ?? 0) - left) / scale,
      y: ((document?.top ?? 0) - top) / scale,
    },
  }
}

function boundsOf(layer: HTMLElement): Box | null {
  const clip = layer.parentElement
  return (
    clip && { x: 0, y: 0, width: clip.clientWidth, height: clip.scrollHeight }
  )
}

/** The event's place in the layer, from whichever document it was heard in. */
export function pointIn(
  editor: Editor,
  layer: HTMLElement,
  event: Pick<PointerEvent, 'clientX' | 'clientY' | 'target'>,
): Point {
  const { scale, origin } = placeOf(editor, layer)
  const target = event.target as Node | null
  const heardIn = target?.ownerDocument ?? target
  if (heardIn === editor.view.dom.ownerDocument) {
    return { x: event.clientX + origin.x, y: event.clientY + origin.y }
  }
  const { left, top } = layer.getBoundingClientRect()
  return { x: (event.clientX - left) / scale, y: (event.clientY - top) / scale }
}

/** The event's place in the editor's document, for one heard in the layer. */
export function clientPoint(
  editor: Editor,
  layer: HTMLElement,
  event: Pick<PointerEvent, 'clientX' | 'clientY' | 'target'>,
): Point {
  const { origin } = placeOf(editor, layer)
  const { x, y } = pointIn(editor, layer, event)
  return { x: x - origin.x, y: y - origin.y }
}

/** Whether what scrolls moves the text under the layer: from around it, or a table in it. */
function movesText(scroller: Node, text: Element, layer: Element) {
  return scroller.contains(text)
    ? !scroller.contains(layer)
    : text.contains(scroller)
}

const hasCoarsePointer = () =>
  globalThis.matchMedia?.('(pointer: coarse)').matches ?? false

interface Measuring extends Pick<
  ScreenOptions,
  'showsInsert' | 'isClipped' | 'isActive'
> {
  readonly pointer: Point | null
  readonly isTouch: boolean
}

function layoutOf(
  editor: Editor,
  layer: HTMLElement,
  { showsInsert, isClipped, isActive, pointer, isTouch }: Measuring,
): ContentLayout {
  const { scale, origin } = placeOf(editor, layer)
  const measured = measureScreen(editor, origin, showsInsert)
  const screen = isActive ? measured : unselected(measured)
  const metrics = metricsFor(isTouch, scale)
  return {
    screen,
    metrics,
    scale,
    hover: pointer ? hoverAt(screen, pointer, metrics) : NO_HOVER,
    bounds: isClipped ? boundsOf(layer) : null,
  }
}

/** The layout with what the pointer is over now. */
const hovering = (point: Point | null) => (prev: ContentLayout | null) => {
  if (!prev) return prev
  const hover = point ? hoverAt(prev.screen, point, prev.metrics) : NO_HOVER
  return isEqual(prev.hover, hover) ? prev : { ...prev, hover }
}

interface ContentListeners {
  readonly measure: () => void
  readonly track: (event: PointerEvent) => void
  readonly leave: () => void
}

/** Listens for whatever moves the content or points at it; the result stops. */
function watchContent(
  editor: Editor,
  layer: HTMLElement,
  { measure, track, leave }: ContentListeners,
) {
  const { dom } = editor.view
  const controller = new AbortController()
  const options = { signal: controller.signal, passive: true }
  let frame = 0
  const measureSoon = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(measure)
  }
  const onScroll = ({ target }: Event) => {
    if (movesText(target as Node, dom, layer)) measure()
  }
  const stopObserving = observeLayout(dom, measure)
  for (const document of new Set([dom.ownerDocument, layer.ownerDocument])) {
    document.addEventListener('pointermove', track, options)
    document.addEventListener('pointerdown', track, options)
    document.addEventListener('scroll', onScroll, { ...options, capture: true })
  }
  const page = layer.ownerDocument.documentElement
  page.addEventListener('pointerleave', leave, options)
  editor.on('transaction', measureSoon)
  measure()
  return () => {
    controller.abort()
    stopObserving()
    cancelAnimationFrame(frame)
    editor.off('transaction', measureSoon)
  }
}

/** What the controls of the edited content are placed by, measured as it changes, scrolls or a pointer moves over it; null while clipped ones have nothing to show. */
export function useContentScreen(
  editor: Editor,
  layer: HTMLElement | null,
  { showsInsert, isClipped, isActive, isHeld, revision }: ScreenOptions,
): ContentLayout | null {
  const [layout, setLayout] = useState<ContentLayout | null>(null)
  const pointerRef = useRef<Point | null>(null)
  const isTouchRef = useRef<boolean | null>(null)

  const measure = useEffectEvent(() => {
    if (!layer || editor.isDestroyed) return
    const pointer = pointerRef.current
    const showsNone = isClipped && !isActive && !pointer
    const next = showsNone
      ? null
      : layoutOf(editor, layer, {
          showsInsert,
          isClipped,
          isActive,
          pointer,
          isTouch: isTouchRef.current ?? hasCoarsePointer(),
        })
    setLayout((prev) => (isEqual(prev, next) ? prev : next))
  })

  const track = useEffectEvent((event: PointerEvent) => {
    if (!layer || isHeld || editor.isDestroyed) return
    const isTouch = event.pointerType === 'touch'
    const isOver =
      !isTouch &&
      (!isClipped || layer.parentElement!.contains(event.target as Node))
    const point = isOver ? pointIn(editor, layer, event) : null
    const hasTurned =
      isTouch !== isTouchRef.current || isOver !== (pointerRef.current !== null)
    isTouchRef.current = isTouch
    pointerRef.current = point
    if (hasTurned) {
      measure()
      return
    }
    setLayout(hovering(point))
  })

  const leave = useEffectEvent(() => {
    if (isHeld) return
    pointerRef.current = null
    measure()
  })

  useEffect(() => {
    if (!layer) return
    return onEditorView(editor, () =>
      watchContent(editor, layer, {
        measure: () => measure(),
        track: (event) => track(event),
        leave: () => leave(),
      }),
    )
  }, [editor, layer])

  useEffect(
    () => measure(),
    [layer, showsInsert, isActive, isClipped, revision],
  )
  return layout
}
