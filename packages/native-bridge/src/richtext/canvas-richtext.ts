'use client'

import { useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'

import type { Point } from '#protocol'

import { useBridge } from '#bridge'
import { type CanvasValue, useCanvas } from '#canvas'
import { frameProjection } from '#canvas/node-rects.js'

import { placeSelection, startEditing } from './canvas-placement.js'
import { listenForDoubleTaps } from './double-tap.js'
import { editableFieldAt } from './frame-fields.js'
import {
  deactivate,
  type FieldKey,
  type RichtextStore,
  setHovered,
} from './richtext-store.js'
import { type RichtextHost, useRichtextBridge } from './use-richtext-bridge.js'
import { wordAt } from './word-at.js'

type Doc = PageDocument<SchemaRegistry>

/** Edits the field under a point, with the word there selected. */
function editWordAt(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
  point: Point,
) {
  const hit = editableFieldAt(canvas.surface, doc, point)
  if (!hit) return
  const { editor, local, frameId, nodeId, fieldPath } = hit
  const pos = editor.view.posAtCoords({ left: local.x, top: local.y })?.pos
  startEditing(store, {
    frameId,
    nodeId,
    fieldPath,
    initialSelection: pos === undefined ? local : wordAt(editor.state.doc, pos),
  })
}

function canvasHost(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
): RichtextHost {
  return {
    activate({ nodeId, fieldPath }, selection) {
      const domPath = fieldDomPath(doc, nodeId, fieldPath)
      if (!domPath || !doc.getRichTextFragment(nodeId, domPath)) return false
      const field: FieldKey = { nodeId, fieldPath: domPath }
      const placed = placeSelection(canvas, field, selection)
      if (placed) startEditing(store, { ...field, ...placed })
      return placed !== null
    },
    deactivate: () => deactivate(store),
    project(rect) {
      const frameId = store.getState().target?.frameId
      const project = frameId ? frameProjection(canvas, frameId) : null
      return project ? project(rect) : null
    },
  }
}

function endWhenFieldGone(doc: Doc, store: RichtextStore) {
  const check = () => {
    const { target } = store.getState()
    if (target && !doc.getRichTextFragment(target.nodeId, target.fieldPath)) {
      deactivate(store)
    }
  }
  doc.ydoc.on('afterTransaction', check)
  return () => doc.ydoc.off('afterTransaction', check)
}

function trackHover(
  root: HTMLElement,
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
) {
  const controller = new AbortController()
  const { signal } = controller
  const move = (event: PointerEvent) => {
    if (store.getState().target) return
    const hit = editableFieldAt(canvas.surface, doc, {
      x: event.clientX,
      y: event.clientY,
    })
    setHovered(
      store,
      hit && {
        frameId: hit.frameId,
        nodeId: hit.nodeId,
        fieldPath: hit.fieldPath,
      },
    )
  }
  root.addEventListener('pointermove', move, { signal })
  root.addEventListener('pointerleave', () => setHovered(store, null), {
    signal,
  })
  return () => {
    controller.abort()
    setHovered(store, null)
  }
}

/**
 * Inline richtext editing on the canvas: a double tap or double click edits
 * the field under it with the word there selected, native's `richtext.*`
 * messages edit and format fields, and editing ends when editing turns off
 * or the field goes away. With pointer input it tracks the field under the
 * pointer for the overlay's text field hints.
 */
export function useCanvasRichtext(doc: Doc, store: RichtextStore) {
  const canvas = useCanvas()
  const { input, readOnly } = useBridge().configure
  useEffect(() => {
    if (readOnly) deactivate(store)
  }, [readOnly, store])
  useEffect(() => endWhenFieldGone(doc, store), [doc, store])
  useEffect(() => {
    const root = canvas.rootRef.current
    if (!root || readOnly) return
    const stopTaps = listenForDoubleTaps(root, (point) =>
      editWordAt(canvas, doc, store, point),
    )
    const stopHover =
      input === 'pointer' ? trackHover(root, canvas, doc, store) : null
    return () => {
      stopTaps()
      stopHover?.()
    }
  }, [canvas, doc, store, readOnly, input])
  const host = useMemo(
    () => canvasHost(canvas, doc, store),
    [canvas, doc, store],
  )
  useRichtextBridge(store, host)
}
