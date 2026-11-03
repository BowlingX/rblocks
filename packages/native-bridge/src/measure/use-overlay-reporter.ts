'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { IntlShape } from 'react-intl'

import { getNodeLabel } from '@rblocks/core/internal/editor/node-label.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { useIntl } from 'react-intl'

import { useBridge, useFrameChannel } from '#bridge'
import { createNodeRectCache, useCanvas, useFrameLayoutChanges } from '#canvas'
import { useRemoteUsers } from '#presence'
import { useSelection } from '#selection'

import { measureOverlay } from './overlay.js'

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

/**
 * Reports `overlay` once per frame whenever the camera, the selection, the
 * hover, the remote users or the layout in a frame changed; reads a frame
 * only after its layout or the document changed.
 */
export function useOverlayReporter(doc: Doc) {
  const canvas = useCanvas()
  const { runtime } = useBridge()
  const selection = useSelection()
  const users = useRemoteUsers()
  const intl = useIntl()
  const rects = useMemo(() => createNodeRectCache(canvas), [canvas])
  const labels = useMemo(() => labelCache(doc, intl), [doc, intl])
  const invalidate = useFrameChannel('overlay', () =>
    measureOverlay(
      canvas.store.getState(),
      selection.getState(),
      users,
      (nodeId) => ({
        nodeId,
        label: labels.of(nodeId),
        rects: rects.of(nodeId),
      }),
    ),
  )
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
  useEffect(
    () => canvas.store.subscribe(invalidate),
    [canvas.store, invalidate],
  )
  useEffect(() => selection.subscribe(invalidate), [selection, invalidate])
  useEffect(invalidate, [invalidate, rects, labels, users])
}
