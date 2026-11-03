'use client'

import { useCallback, useEffect } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { useIntl } from 'react-intl'

import { useFrameChannel } from '#bridge'
import { useCanvas, useCanvasChanges } from '#canvas'
import { componentLabel } from '#outline'
import { useRemoteUsers } from '#presence'
import { useSelection } from '#selection'

import { measureOverlay } from './overlay.js'

/** Reports `overlay` once per frame whenever the camera, the selection, the hover, the remote users or the layout in a frame changed. */
export function useOverlayReporter(doc: PageDocument<SchemaRegistry>) {
  const canvas = useCanvas()
  const users = useRemoteUsers()
  const selection = useSelection()
  const intl = useIntl()
  const label = useCallback(
    (nodeId: string) => componentLabel(doc, intl, nodeId),
    [doc, intl],
  )
  const invalidate = useFrameChannel('overlay', () =>
    measureOverlay(canvas, selection.getState(), users, label),
  )
  useCanvasChanges(invalidate)
  useEffect(() => selection.subscribe(invalidate), [selection, invalidate])
  useEffect(invalidate, [invalidate, label, users])
}
