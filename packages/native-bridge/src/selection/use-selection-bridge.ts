'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { isSelectableNode } from '@rblocks/core/cms/document.js'

import type { MessageHandlers } from '#transport'

import {
  useBridge,
  useBridgeHandlers,
  useFrameChannel,
  useNativeCapability,
} from '#bridge'
import { clientPointOf, useCanvas, worldPointOf } from '#canvas'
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

/** Takes a world point before the canvas selects there; true keeps the selection as it is. */
export type PointClaim = (point: Point) => boolean

function usePick(doc: Doc, claim: PointClaim) {
  const { runtime } = useBridge()
  const canvas = useCanvas()
  const selection = useSelection()
  const revealed = useNativeCapability('outline')
  return useCallback(
    (point: Point, extend: boolean) => {
      if (claim(point)) return selection.getState().nodeIds
      const hit = nodeAt(canvas.surface, doc, clientPointOf(canvas, point))
      const current = selection.getState().nodeIds
      selectNodes(selection, selectionAfterHit(current, hit, extend))
      const { nodeIds } = selection.getState()
      if (revealed && hit && nodeIds.includes(hit)) {
        runtime.emit('outline.reveal', { nodeId: hit })
      }
      return nodeIds
    },
    [runtime, canvas, doc, selection, claim, revealed],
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

function usePointerPick(pick: (point: Point, extend: boolean) => unknown) {
  const { input } = useBridge().configure
  const canvas = useCanvas()
  useEffect(() => {
    const root = canvas.rootRef.current
    if (input !== 'pointer' || !root) return
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return
      pick(
        worldPointOf(canvas, { x: event.clientX, y: event.clientY }),
        event.shiftKey || event.metaKey,
      )
    }
    root.addEventListener('pointerdown', down, { passive: true })
    return () => root.removeEventListener('pointerdown', down)
  }, [input, canvas, pick])
}

/**
 * Keeps the selection in step with native: answers the selection and hover
 * messages, picks nodes under the pointer with pointer input, reports
 * `selection.changed` and asks a native that announced `outline` to reveal
 * what the canvas selected.
 * `claim` sees every point first, e.g. the field edited in place; keep it
 * stable.
 */
export function useSelectionBridge(doc: Doc, claim: PointClaim) {
  const selection = useSelection()
  const pick = usePick(doc, claim)
  useSelectionReport(doc)
  usePointerPick(pick)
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
      'pointer.hover': ({ enabled, inside }) =>
        setHover(selection, { hoverEnabled: enabled, pointerInside: inside }),
    }),
    [doc, selection, pick],
  )
  useBridgeHandlers(handlers)
}
