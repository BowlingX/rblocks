'use client'

import { useEffect } from 'react'

import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { isSelectableNode } from '@rblocks/core/cms/document.js'

import type { Point } from '#protocol'

import { useBridge, useNativeCapability } from '#bridge'
import { useCanvas, whenChanged } from '#canvas'
import { nodeHitAt } from '#canvas/node-at-point.js'
import { passiveListeners, pointOf } from '#canvas/passive-listeners.js'
import { editableFieldOf, setHovered, useRichtext } from '#richtext'
import { setHover, useSelection } from '#selection'

type Doc = PageDocument<SchemaRegistry>

const NOTHING = { nodeId: null, field: null }

type NodeHit = NonNullable<ReturnType<typeof nodeHitAt>>

function hoverOf(doc: Doc, hit: NodeHit, hintsFields: boolean) {
  return {
    nodeId: isSelectableNode(doc, hit.nodeId) ? hit.nodeId : null,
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

function followPointer(
  root: HTMLElement,
  onPointer: (point: Point | null) => void,
) {
  const { on, stop } = passiveListeners(root)
  on('pointermove', (event) => onPointer(pointOf(event)))
  on('pointerleave', () => onPointer(null))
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
 * With pointer input, hit tests what is under the pointer once per frame
 * after it moved, the page scrolled, the world followed native's camera or a
 * frame moved under it, or native's
 * hover switch or the edited field changed:
 * the node the selection hovers and, once native announced `richtext` for an
 * editable document, the field the overlay hints while hover is on and no
 * field is edited.
 */
export function usePointerHover(doc: Doc) {
  const richtext = useRichtext()
  const inPlace = useNativeCapability('richtext')
  const { input, readOnly } = useBridge().configure
  const editable = inPlace && !readOnly
  const { rootRef, surface, store } = useCanvas()
  const selection = useSelection()
  useEffect(() => {
    const root = rootRef.current
    if (input !== 'pointer' || !root) return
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
    const stopSwitch = whenChanged(selection, (s) => s.hoverEnabled, schedule)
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
  }, [input, editable, rootRef, surface, store, selection, richtext, doc])
}
