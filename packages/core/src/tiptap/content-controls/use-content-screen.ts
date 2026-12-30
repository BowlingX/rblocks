'use client'

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'

import type { Editor } from '@tiptap/core'

import { isEqual } from 'es-toolkit'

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
  /** Keeps the controls inside the layer's parent, which clips them. */
  readonly isClipped: boolean
  /** False while the editor's selection brings up no controls. */
  readonly isActive: boolean
  /** Whether the controls stay as they are, whatever the pointer does. */
  readonly isHeld: boolean
  /** Measures anew when it changes. */
  readonly revision: unknown
}

/** The frame the editor is in, as seen from a layer outside it. */
export function frameBetween(editor: Editor, layer: HTMLElement | null) {
  const { ownerDocument } = editor.view.dom
  if (!layer || layer.ownerDocument === ownerDocument) return null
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

const hasCoarsePointer = () =>
  globalThis.matchMedia?.('(pointer: coarse)').matches ?? false

/** What the controls of the edited content are placed by, measured as it changes, scrolls or a pointer moves over it. */
export function useContentScreen(
  editor: Editor,
  layer: HTMLElement | null,
  { isClipped, isActive, isHeld, revision }: ScreenOptions,
) {
  const [layout, setLayout] = useState<ContentLayout | null>(null)
  const pointerRef = useRef<Point | null>(null)
  const isTouchRef = useRef<boolean | null>(null)

  const measure = useEffectEvent(() => {
    if (!layer || editor.isDestroyed) return
    const { scale, origin } = placeOf(editor, layer)
    const measured = measureScreen(editor, origin)
    const screen = isActive ? measured : unselected(measured)
    const metrics = metricsFor(isTouchRef.current ?? hasCoarsePointer(), scale)
    const pointer = pointerRef.current
    const next: ContentLayout = {
      screen,
      metrics,
      scale,
      hover: pointer ? hoverAt(screen, pointer, metrics) : NO_HOVER,
      bounds: isClipped ? boundsOf(layer) : null,
    }
    setLayout((prev) => (isEqual(prev, next) ? prev : next))
  })

  const track = useEffectEvent((event: PointerEvent) => {
    if (!layer || isHeld || editor.isDestroyed) return
    const isTouch = event.pointerType === 'touch'
    const turned = isTouch !== isTouchRef.current
    isTouchRef.current = isTouch
    const point = isTouch ? null : pointIn(editor, layer, event)
    pointerRef.current = point
    if (turned) {
      measure()
      return
    }
    setLayout((prev) => {
      if (!prev) return prev
      const hover = point ? hoverAt(prev.screen, point, prev.metrics) : NO_HOVER
      return isEqual(prev.hover, hover) ? prev : { ...prev, hover }
    })
  })

  const leave = useEffectEvent(() => {
    if (isHeld) return
    pointerRef.current = null
    setLayout((prev) => prev && { ...prev, hover: NO_HOVER })
  })

  useEffect(() => {
    if (!layer) return
    return onEditorView(editor, (dom) => {
      const controller = new AbortController()
      const options = { signal: controller.signal, passive: true }
      let frame = 0
      const measureSoon = () => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => measure())
      }
      const observer = new ResizeObserver(() => measure())
      observer.observe(dom)
      for (const document of new Set([
        dom.ownerDocument,
        layer.ownerDocument,
      ])) {
        document.addEventListener('pointermove', (e) => track(e), options)
        document.addEventListener('pointerdown', (e) => track(e), options)
        document.addEventListener('scroll', () => measure(), {
          ...options,
          capture: true,
        })
      }
      layer.ownerDocument.documentElement.addEventListener(
        'pointerleave',
        () => leave(),
        options,
      )
      editor.on('transaction', measureSoon)
      measure()
      return () => {
        controller.abort()
        observer.disconnect()
        cancelAnimationFrame(frame)
        editor.off('transaction', measureSoon)
      }
    })
  }, [editor, layer])

  const [count, setCount] = useState(0)
  useEffect(() => measure(), [layer, isActive, isClipped, revision, count])

  const remeasure = useCallback(() => setCount((prev) => prev + 1), [])
  return { layout, remeasure }
}
