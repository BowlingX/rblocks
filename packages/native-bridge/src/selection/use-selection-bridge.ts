'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { isSelectableNode } from '@rblocks/core/cms/document.js'

import type { MessageHandlers } from '#transport'

import { useBridge, useBridgeHandlers, useFrameChannel } from '#bridge'
import { useCanvas } from '#canvas'
import { type NativeMessages, type Point } from '#protocol'

import { nodeAt } from './hit-test.js'
import { useSelection } from './selection-context.js'
import {
  pruneSelection,
  selectionAfterHit,
  selectNodes,
  setHover,
} from './selection-store.js'

type Doc = PageDocument<SchemaRegistry>

/** Takes a point before the canvas selects there; true keeps the selection as it is. */
export type PointClaim = (point: Point) => boolean

const UNCLAIMED: PointClaim = () => false

function usePick(doc: Doc, claim: PointClaim) {
  const { runtime } = useBridge()
  const { surface } = useCanvas()
  const selection = useSelection()
  return useCallback(
    (point: Point, extend: boolean) => {
      if (claim(point)) return selection.getState().nodeIds
      const hit = nodeAt(surface, doc, point)
      const current = selection.getState().nodeIds
      selectNodes(selection, selectionAfterHit(current, hit, extend))
      const { nodeIds } = selection.getState()
      if (hit && nodeIds.includes(hit)) {
        runtime.emit('outline.reveal', { nodeId: hit })
      }
      return nodeIds
    },
    [runtime, surface, doc, selection, claim],
  )
}

function useSelectionReport(doc: Doc) {
  const selection = useSelection()
  const invalidate = useFrameChannel('selection.changed', () => ({
    nodeIds: [...selection.getState().nodeIds],
  }))
  useEffect(() => selection.subscribe(invalidate), [selection, invalidate])
  useEffect(() => {
    const prune = () =>
      pruneSelection(selection, (nodeId) => isSelectableNode(doc, nodeId))
    doc.tree.observe(prune)
    return () => doc.tree.unobserve(prune)
  }, [doc, selection])
}

function usePointerInput(
  doc: Doc,
  pick: (point: Point, extend: boolean) => unknown,
) {
  const { input } = useBridge().configure
  const { rootRef, surface, store } = useCanvas()
  const selection = useSelection()
  useEffect(() => {
    const root = rootRef.current
    if (input !== 'pointer' || !root) return
    let pointer: Point | null = null
    const hover = () =>
      setHover(selection, {
        pointerNodeId: pointer && nodeAt(surface, doc, pointer),
      })
    const move = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY }
      hover()
    }
    const leave = () => {
      pointer = null
      hover()
    }
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return
      pick(
        { x: event.clientX, y: event.clientY },
        event.shiftKey || event.metaKey,
      )
    }
    let frame: number | null = null
    const hoverAfterCamera = () => {
      frame ??= requestAnimationFrame(() => {
        frame = null
        hover()
      })
    }
    root.addEventListener('pointermove', move)
    root.addEventListener('pointerleave', leave)
    root.addEventListener('pointerdown', down)
    const stopCamera = store.subscribe((state, previous) => {
      const moved =
        state.transform !== previous.transform ||
        state.origins !== previous.origins
      if (moved && pointer) hoverAfterCamera()
    })
    return () => {
      stopCamera()
      if (frame !== null) cancelAnimationFrame(frame)
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerleave', leave)
      root.removeEventListener('pointerdown', down)
      setHover(selection, { pointerNodeId: null })
    }
  }, [input, rootRef, surface, store, selection, doc, pick])
}

/**
 * Keeps the selection in step with native: answers the selection and hover
 * messages, picks nodes under the pointer with pointer input, reports
 * `selection.changed` and asks native to reveal what the canvas selected.
 * `claim` sees every point first, e.g. the field edited in place; keep it
 * stable.
 */
export function useSelectionBridge(doc: Doc, claim: PointClaim = UNCLAIMED) {
  const selection = useSelection()
  const pick = usePick(doc, claim)
  useSelectionReport(doc)
  usePointerInput(doc, pick)
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'selection.set': ({ nodeIds }) =>
        selectNodes(
          selection,
          nodeIds.filter((nodeId) => isSelectableNode(doc, nodeId)),
        ),
      'selection.at': ({ point, extend }) => ({
        nodeIds: [...pick(point, extend)],
      }),
      'selection.hover': ({ nodeId }) =>
        setHover(selection, { highlightNodeId: nodeId }),
      'pointer.hover': ({ enabled }) =>
        setHover(selection, { hoverEnabled: enabled }),
    }),
    [doc, selection, pick],
  )
  useBridgeHandlers(handlers)
}
