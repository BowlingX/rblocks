'use client'

import { useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { watchFragmentGone } from '@rblocks/core/internal/editor/richtext/watch-fragment-gone.js'

import type { Point } from '#protocol'

import { useBridge, useNativeCapability } from '#bridge'
import { type CanvasValue, useCanvas } from '#canvas'
import { frameProjection } from '#canvas/node-rects.js'

import { placeSelection, startEditing } from './canvas-placement.js'
import {
  listenForDoubleClicks,
  listenForLongPresses,
  type LongPressHandlers,
} from './edit-gestures.js'
import { editableFieldAt, fieldEditorIn } from './frame-fields.js'
import { useRichtext } from './richtext-context.js'
import {
  deactivate,
  editsAt,
  type FieldEditor,
  type RichtextStore,
  setPressed,
} from './richtext-store.js'
import { type RichtextHost, useRichtextBridge } from './use-richtext-bridge.js'
import { wordAt } from './word-at.js'

type Doc = PageDocument<SchemaRegistry>

type FieldHit = NonNullable<ReturnType<typeof editableFieldAt>>

function wordAtPoint(editor: FieldEditor, local: Point) {
  const pos = editor.view.posAtCoords({ left: local.x, top: local.y })?.pos
  return pos === undefined ? local : wordAt(editor.state.doc, pos)
}

function editWordAt(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
  point: Point,
) {
  const hit = editableFieldAt(canvas.surface, doc, point)
  if (!hit) return
  const { frameDocument, local, field } = hit
  const editor = fieldEditorIn(frameDocument, field)
  startEditing(store, {
    ...field,
    initialSelection: editor ? wordAtPoint(editor, local) : local,
  })
}

function pressToEdit(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
): LongPressHandlers {
  let held: FieldHit | null = null
  return {
    hold(point) {
      held = editsAt(store, point)
        ? null
        : editableFieldAt(canvas.surface, doc, point)
      if (held) setPressed(store, { ...held.field, stage: 'holding' })
      return held !== null
    },
    ready() {
      if (held) setPressed(store, { ...held.field, stage: 'ready' })
    },
    release() {
      setPressed(store, null)
      if (held) {
        startEditing(store, { ...held.field, initialSelection: held.local })
      }
      held = null
    },
    cancel() {
      held = null
      setPressed(store, null)
    },
  }
}

function listenForEditGestures(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
  root: HTMLElement,
) {
  const stopClicks = listenForDoubleClicks(root, (point) =>
    editWordAt(canvas, doc, store, point),
  )
  const stopPresses = listenForLongPresses(
    root,
    pressToEdit(canvas, doc, store),
  )
  return () => {
    stopClicks()
    stopPresses()
  }
}

function canvasHost(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
): RichtextHost {
  return {
    activate(field, selection) {
      if (!doc.getRichTextFragment(field.nodeId, field.fieldPath)) return false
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

function watchTarget(doc: Doc, store: RichtextStore) {
  const target = store.getState().target
  return (
    target &&
    watchFragmentGone(
      doc,
      target.nodeId,
      target.fieldPath,
      doc.getRichTextFragment(target.nodeId, target.fieldPath),
      () => deactivate(store),
    )
  )
}

function endWhenFieldGone(doc: Doc, store: RichtextStore) {
  let stop = watchTarget(doc, store)
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.target === previous.target) return
    stop?.()
    stop = watchTarget(doc, store)
  })
  return () => {
    unsubscribe()
    stop?.()
  }
}

/**
 * Inline richtext editing on the canvas: once native announced `richtext`, a
 * double click edits the field under it with the word there selected and a
 * long press with touch or a pen with the caret there, native's `richtext.*`
 * messages edit and format fields, and editing ends when editing turns off
 * or the field goes away or is replaced.
 */
export function useCanvasRichtext(doc: Doc) {
  const store = useRichtext()
  const canvas = useCanvas()
  const { readOnly } = useBridge().configure
  const inPlace = useNativeCapability('richtext')
  useEffect(() => {
    if (readOnly) deactivate(store)
  }, [readOnly, store])
  useEffect(() => endWhenFieldGone(doc, store), [doc, store])
  useEffect(() => {
    const root = canvas.rootRef.current
    if (!root || readOnly || !inPlace) return
    return listenForEditGestures(canvas, doc, store, root)
  }, [canvas, doc, store, readOnly, inPlace])
  const host = useMemo(
    () => canvasHost(canvas, doc, store),
    [canvas, doc, store],
  )
  useRichtextBridge(doc, host)
}
