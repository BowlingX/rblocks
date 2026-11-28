'use client'

import { useEffect } from 'react'

import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'

import type { Point } from '#protocol'

import { useCanvas, whenChanged } from '#canvas'
import { type NodeHit, nodeHitAt } from '#canvas/node-at-point.js'
import { passiveListeners, pointOf } from '#canvas/passive-listeners.js'
import {
  editableFieldOf,
  setHovered,
  useEditsInPlace,
  useRichtext,
} from '#richtext'
import { setHover, useSelection } from '#selection'
import { componentOf } from '#selection/hit-test.js'

type Doc = PageDocument<SchemaRegistry>

const NOTHING = { nodeId: null, field: null }

function hoverOf(doc: Doc, hit: NodeHit, hintsFields: boolean) {
  return {
    nodeId: componentOf(doc, hit),
    field:
      hintsFields && !hit.isSymbol
        ? editableFieldOf(hit.hit.target, hit.iframeId)
        : null,
  }
}

function hoverAt(
  surface: FrameSurface,
  doc: Doc,
  point: Point | null,
  hintsFields: boolean,
) {
  const hit = point && nodeHitAt(surface, doc, point)
  return hit ? hoverOf(doc, hit, hintsFields) : NOTHING
}

const HOVERING = new Set(['mouse', 'pen'])

function followPointer(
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

function followMoves(
  store: ReturnType<typeof useCanvas>['store'],
  moved: () => void,
) {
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

/**
 * Hit tests what is under a mouse or pen, whatever the configured input, once
 * per frame after it moved, the page scrolled, the world followed native's
 * camera or a frame moved under it, or native's hover switch or the edited
 * field changed: the node the selection hovers and, once native announced
 * `richtext` for an editable document, the field the overlay hints while hover
 * is on and no field is edited. Native pauses hover for its drags, which move
 * the pointer unseen, so a pause forgets the pointer until it moves again.
 */
export function usePointerHover(doc: Doc) {
  const richtext = useRichtext()
  const editable = useEditsInPlace()
  const { rootRef, surface, store } = useCanvas()
  const selection = useSelection()
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let pointer: Point | null = null
    let frame: number | null = null
    const hover = () => {
      frame = null
      const hintsFields =
        editable &&
        selection.getState().hoverEnabled &&
        !richtext.getState().target
      const { nodeId, field } = hoverAt(surface, doc, pointer, hintsFields)
      setHover(selection, { pointerNodeId: nodeId })
      setHovered(richtext, field)
    }
    const schedule = () => {
      frame ??= requestAnimationFrame(hover)
    }
    const stopPointer = followPointer(root, (point) => {
      pointer = point
      schedule()
    })
    const stopMoves = followMoves(store, () => {
      if (pointer) schedule()
    })
    const stopSwitch = whenChanged(
      selection,
      (s) => s.hoverEnabled,
      () => {
        if (!selection.getState().hoverEnabled) pointer = null
        schedule()
      },
    )
    const stopEditing = whenChanged(richtext, (s) => s.target, schedule)
    return () => {
      stopPointer()
      stopMoves()
      stopSwitch()
      stopEditing()
      if (frame !== null) cancelAnimationFrame(frame)
      setHover(selection, { pointerNodeId: null })
      setHovered(richtext, null)
    }
  }, [editable, rootRef, surface, store, selection, richtext, doc])
}
