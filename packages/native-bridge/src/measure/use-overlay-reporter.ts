'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { IntlShape } from 'react-intl'

import { getNodeLabel } from '@rblocks/core/internal/editor/node-label.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { useIntl } from 'react-intl'

import type { NodeRectCache } from '#canvas/node-rects.js'

import { useBridge, useFrameChannel } from '#bridge'
import { createNodeRectCache, useCanvas, useFrameLayoutChanges } from '#canvas'
import { useRemoteEditingTargets } from '#presence'
import {
  caretReport,
  measureRichtextOverlay,
  useRichtext,
  useRichtextChanges,
} from '#richtext'
import { useSelection } from '#selection'

import { type MeasureNode, measureOverlay } from './overlay.js'
import { measureRemoteTargets } from './remote-targets.js'

type Doc = PageDocument<SchemaRegistry>

function labelCache(doc: Doc, intl: IntlShape) {
  const labels = new Map<string, string>()
  return {
    of: (nodeId: string) =>
      getOrCreate(labels, nodeId, () =>
        getNodeLabel(
          nodeId,
          { type: doc.getNodeType(nodeId) ?? '' },
          doc,
          intl,
        ),
      ),
    forget: () => labels.clear(),
  }
}

type LabelCache = ReturnType<typeof labelCache>

function nodeMeasure(rects: NodeRectCache, labels: LabelCache): MeasureNode {
  return (nodeId) => ({
    nodeId,
    label: labels.of(nodeId),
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
  useFrameLayoutChanges(
    useCallback(
      (frameId: string) => {
        rects.forget(frameId)
        invalidate()
        runtime.flush()
      },
      [rects, invalidate, runtime],
    ),
  )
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
 * Reports `overlay` once per frame whenever the camera, the selection, the
 * hover, the remote users, inline richtext editing or the layout in a frame
 * changed; reads a frame only after its layout or the document changed.
 */
export function useOverlayReporter(doc: Doc) {
  const canvas = useCanvas()
  const { configure } = useBridge()
  const selection = useSelection()
  const richtext = useRichtext()
  const editing = useRemoteEditingTargets()
  const intl = useIntl()
  const rects = useMemo(() => createNodeRectCache(canvas), [canvas])
  const labels = useMemo(() => labelCache(doc, intl), [doc, intl])
  const node = useMemo(() => nodeMeasure(rects, labels), [rects, labels])
  const { input } = configure
  const caret = caretReport(configure.protocol)
  const invalidate = useFrameChannel('overlay', () =>
    measureOverlay(
      canvas.store.getState(),
      selection.getState(),
      node,
      measureRemoteTargets(doc, rects, labels.of, editing),
      measureRichtextOverlay(doc, richtext, rects, { input, caret }),
    ),
  )
  useForgetOnChanges(doc, rects, labels, invalidate)
  useEffect(
    () => canvas.store.subscribe(invalidate),
    [canvas.store, invalidate],
  )
  useEffect(() => selection.subscribe(invalidate), [selection, invalidate])
  useRichtextChanges(richtext, invalidate)
  useEffect(invalidate, [invalidate, rects, labels, editing, input, caret])
}
