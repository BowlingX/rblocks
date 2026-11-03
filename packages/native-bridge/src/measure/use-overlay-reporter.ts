'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { IntlShape } from 'react-intl'

import { getNodeLabel } from '@rblocks/core/internal/editor/node-label.js'
import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { useIntl } from 'react-intl'

import { useBridge, useFrameChannel } from '#bridge'
import { createNodeRectCache, useCanvas, useFrameLayoutChanges } from '#canvas'
import { useRemoteUsers } from '#presence'
import {
  measureRichtextOverlay,
  useRichtext,
  useRichtextChanges,
} from '#richtext'
import { useSelection } from '#selection'

import { measureOverlay, type OverlayTargets } from './overlay.js'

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

type RectCache = ReturnType<typeof createNodeRectCache>

type LabelCache = ReturnType<typeof labelCache>

function overlayTargets(
  doc: Doc,
  rects: RectCache,
  labels: LabelCache,
): OverlayTargets {
  return {
    node: (nodeId) => ({
      nodeId,
      label: labels.of(nodeId),
      rects: rects.of(nodeId),
    }),
    field: (nodeId, fieldPath) => {
      const domPath = fieldDomPath(doc, nodeId, fieldPath)
      return {
        nodeId,
        label: labels.of(nodeId),
        rects: domPath ? rects.ofField(nodeId, domPath) : rects.of(nodeId),
      }
    },
  }
}

/** Drops what the caches read in a frame once its layout changed, everything once the document changed, and invalidates. */
function useForgetOnChanges(
  doc: Doc,
  rects: RectCache,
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
  const users = useRemoteUsers()
  const intl = useIntl()
  const rects = useMemo(() => createNodeRectCache(canvas), [canvas])
  const labels = useMemo(() => labelCache(doc, intl), [doc, intl])
  const targets = useMemo(
    () => overlayTargets(doc, rects, labels),
    [doc, rects, labels],
  )
  const invalidate = useFrameChannel('overlay', () =>
    measureOverlay(
      canvas.store.getState(),
      selection.getState(),
      users,
      targets,
      measureRichtextOverlay(canvas, doc, richtext, rects, configure.input),
    ),
  )
  useForgetOnChanges(doc, rects, labels, invalidate)
  useEffect(
    () => canvas.store.subscribe(invalidate),
    [canvas.store, invalidate],
  )
  useEffect(() => selection.subscribe(invalidate), [selection, invalidate])
  useRichtextChanges(richtext, invalidate)
  useEffect(invalidate, [invalidate, rects, labels, users, configure.input])
}
