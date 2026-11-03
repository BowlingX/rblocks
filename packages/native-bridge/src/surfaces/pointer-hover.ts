'use client'

import { useEffect } from 'react'

import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { isSelectableNode } from '@rblocks/core/cms/document.js'
import { getElementAtPoint } from '@rblocks/core/internal/editor/utils.js'

import type { Point } from '#protocol'

import { useBridge } from '#bridge'
import { useCanvas } from '#canvas'
import { editableFieldOf, setHovered, useRichtext } from '#richtext'
import { setHover, useSelection } from '#selection'

type Doc = PageDocument<SchemaRegistry>

const NOTHING = { nodeId: null, field: null }

type NodeHit = NonNullable<ReturnType<typeof getElementAtPoint>>

function hoverOf(doc: Doc, hit: NodeHit) {
  return {
    nodeId: isSelectableNode(doc, hit.nodeId) ? hit.nodeId : null,
    field: hit.isSymbol ? null : editableFieldOf(hit.hit.target, hit.iframeId),
  }
}

function hoverAt(surface: FrameSurface, doc: Doc, point: Point | null) {
  const hit =
    point && getElementAtPoint(surface, point.x, point.y, doc.documentId)
  return hit ? hoverOf(doc, hit) : NOTHING
}

/**
 * With pointer input, hit tests what is under the pointer once per frame
 * after it or the camera moved: the node the selection hovers and, while no
 * field is edited, the field the overlay hints.
 */
export function usePointerHover(doc: Doc) {
  const richtext = useRichtext()
  const { input } = useBridge().configure
  const { rootRef, surface, store } = useCanvas()
  const selection = useSelection()
  useEffect(() => {
    const root = rootRef.current
    if (input !== 'pointer' || !root) return
    let pointer: Point | null = null
    let frame: number | null = null
    const hover = () => {
      frame = null
      const { nodeId, field } = hoverAt(surface, doc, pointer)
      setHover(selection, { pointerNodeId: nodeId })
      setHovered(richtext, richtext.getState().target ? null : field)
    }
    const schedule = () => {
      frame ??= requestAnimationFrame(hover)
    }
    const controller = new AbortController()
    const { signal } = controller
    root.addEventListener(
      'pointermove',
      (event) => {
        pointer = { x: event.clientX, y: event.clientY }
        schedule()
      },
      { signal },
    )
    root.addEventListener(
      'pointerleave',
      () => {
        pointer = null
        schedule()
      },
      { signal },
    )
    const stopCamera = store.subscribe((state, previous) => {
      const moved =
        state.transform !== previous.transform ||
        state.origins !== previous.origins
      if (moved && pointer) schedule()
    })
    return () => {
      controller.abort()
      stopCamera()
      if (frame !== null) cancelAnimationFrame(frame)
      setHover(selection, { pointerNodeId: null })
      setHovered(richtext, null)
    }
  }, [input, rootRef, surface, store, selection, richtext, doc])
}
