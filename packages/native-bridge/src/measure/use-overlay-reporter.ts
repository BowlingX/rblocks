'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { IntlShape } from 'react-intl'

import { useIsTrashedSymbolRef } from '@rblocks/core/internal/cms/symbol-tree/symbol-trash-context.js'
import { getNodeLabel } from '@rblocks/core/internal/editor/node-label.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { useIntl } from 'react-intl'

import type { NodeRectCache } from '#canvas/node-rects.js'

import { useBridge, useFrameChannel } from '#bridge'
import {
  createNodeRectCache,
  useCanvas,
  useFrameLayoutChanges,
  whenChanged,
} from '#canvas'
import { useRemoteEditingTargets } from '#presence'
import {
  measureRichtextOverlay,
  useRichtext,
  useRichtextChanges,
} from '#richtext'
import { hoveredNodeId, type SelectionState, useSelection } from '#selection'

import { type MeasureNode, measureOverlay } from './overlay.js'
import { measureRemoteTargets } from './remote-targets.js'

type Doc = PageDocument<SchemaRegistry>

/** The label the overlay and native show for a node. */
export function nodeLabel(doc: Doc, intl: IntlShape, nodeId: string) {
  return getNodeLabel(
    nodeId,
    { type: doc.getNodeType(nodeId) ?? '' },
    doc,
    intl,
  )
}

function labelCache(doc: Doc, intl: IntlShape) {
  const labels = new Map<string, string>()
  return {
    of: (nodeId: string) =>
      getOrCreate(labels, nodeId, () => nodeLabel(doc, intl, nodeId)),
    forget: () => labels.clear(),
  }
}

type LabelCache = ReturnType<typeof labelCache>

function shownNodes(state: SelectionState) {
  const hovered = hoveredNodeId(state)
  return new Set(hovered ? [...state.nodeIds, hovered] : state.nodeIds)
}

/** Tells whether a node shows a symbol's content; one whose symbol is in the trash shows a placeholder. */
export function useShowsSymbol(doc: Doc) {
  const isTrashedSymbolRef = useIsTrashedSymbolRef()
  return useCallback(
    (nodeId: string) =>
      doc.isSymbolRef(nodeId) && !isTrashedSymbolRef(doc, nodeId),
    [doc, isTrashedSymbolRef],
  )
}

export function nodeMeasure(
  rects: NodeRectCache,
  labelOf: (nodeId: string) => string,
  showsSymbol: (nodeId: string) => boolean,
): MeasureNode {
  return (nodeId) => ({
    nodeId,
    label: labelOf(nodeId),
    isSymbol: showsSymbol(nodeId),
    rects: rects.of(nodeId),
  })
}

function useForgetOnChanges(
  doc: Doc,
  rects: NodeRectCache,
  labels: LabelCache,
  invalidate: () => void,
) {
  const { runtime } = useBridge()
  const selection = useSelection()
  useFrameLayoutChanges(
    useCallback(
      (frameId: string, attributesOnly: boolean) => {
        rects.forget(frameId)
        invalidate()
        if (!attributesOnly) runtime.flush()
      },
      [rects, invalidate, runtime],
    ),
    { attributes: true },
  )
  useEffect(() => {
    let shown = shownNodes(selection.getState())
    return selection.subscribe((state) => {
      const next = shownNodes(state)
      for (const nodeId of next) {
        if (!shown.has(nodeId)) rects.forgetNode(nodeId)
      }
      shown = next
      invalidate()
    })
  }, [selection, rects, invalidate])
  useEffect(() => {
    const changed = () => {
      rects.forget()
      labels.forget()
      invalidate()
    }
    doc.ydoc.on('update', changed)
    return () => doc.ydoc.off('update', changed)
  }, [doc, rects, labels, invalidate])
}

/**
 * Reports `overlay` once per frame whenever a frame moved, the selection, the
 * hover, the remote users, inline richtext editing or the layout in a frame
 * changed: a layout change at once, attributes alone (a script's animated
 * inline styles) on the next frame, once for all frames. Reads the frames again
 * after their layout or the document changed, and a node again as it starts
 * showing selected or hovered.
 */
export function useOverlayReporter(doc: Doc) {
  const canvas = useCanvas()
  const selection = useSelection()
  const richtext = useRichtext()
  const editing = useRemoteEditingTargets()
  const intl = useIntl()
  const rects = useMemo(() => createNodeRectCache(canvas), [canvas])
  const labels = useMemo(() => labelCache(doc, intl), [doc, intl])
  const showsSymbol = useShowsSymbol(doc)
  const node = useMemo(
    () => nodeMeasure(rects, labels.of, showsSymbol),
    [rects, labels, showsSymbol],
  )
  const invalidate = useFrameChannel('overlay', () =>
    measureOverlay(
      selection.getState(),
      node,
      measureRemoteTargets(doc, rects, labels.of, editing),
      measureRichtextOverlay(doc, richtext, rects),
    ),
  )
  useForgetOnChanges(doc, rects, labels, invalidate)
  useEffect(
    () => whenChanged(canvas.store, (state) => state.origins, invalidate),
    [canvas.store, invalidate],
  )
  useRichtextChanges(richtext, invalidate)
  useEffect(invalidate, [invalidate, node, editing])
}
