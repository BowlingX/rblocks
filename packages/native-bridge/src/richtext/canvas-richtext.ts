'use client'

import { useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { watchFragmentGone } from '@rblocks/core/internal/editor/richtext/watch-fragment-gone.js'

import type { DocumentField, Point } from '#protocol'

import { useBridge, useNativeCapability } from '#bridge'
import { type CanvasValue, useCanvas } from '#canvas'
import { type NodeHit, nodeHitAt } from '#canvas/node-at-point.js'
import { frameProjection } from '#canvas/node-rects.js'

import { placeSelection, startEditing } from './canvas-placement.js'
import {
  listenForDoubleClicks,
  listenForLongPresses,
  type PressSession,
} from './edit-gestures.js'
import { editableFieldAt, fieldEditorIn, fieldToEdit } from './frame-fields.js'
import { useRichtext } from './richtext-context.js'
import {
  activeField,
  deactivate,
  type FieldKey,
  type RichtextStore,
  setPressed,
} from './richtext-store.js'
import { type RichtextHost, useRichtextBridge } from './use-richtext-bridge.js'
import { wordAtPoint } from './word-at.js'

type Doc = PageDocument<SchemaRegistry>

type FieldHit = NonNullable<ReturnType<typeof editableFieldAt>>

function editWord(
  store: RichtextStore,
  { frameDocument, local, field }: FieldHit,
) {
  const editor = fieldEditorIn(frameDocument, field)
  const initialSelection = editor ? wordAtPoint(editor, local) : local
  startEditing(store, { ...field, initialSelection }, editor)
}

/** The field a long press on `hit` edits in place; null while a field is edited. */
export function pressedField(store: RichtextStore, hit: NodeHit | null) {
  return hit && !store.getState().target ? fieldToEdit(hit) : null
}

/** Whether native edits richtext in place on this page: it announced `richtext` and the page is not read-only. */
export function useEditsInPlace() {
  const inPlace = useNativeCapability('richtext')
  const { readOnly } = useBridge().configure
  return inPlace && !readOnly
}

function pressToEdit(canvas: CanvasValue, doc: Doc, store: RichtextStore) {
  return (point: Point): PressSession | null => {
    const hit = pressedField(store, nodeHitAt(canvas.surface, doc, point))
    if (!hit) return null
    const { field } = hit
    setPressed(store, { ...field, stage: 'holding' })
    return {
      ready: () => setPressed(store, { ...field, stage: 'ready' }),
      end(edit) {
        if (edit && store.getState().pressed) editWord(store, hit)
        setPressed(store, null)
      },
    }
  }
}

function listenForEditGestures(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
  root: HTMLElement,
) {
  const stopClicks = listenForDoubleClicks(root, (point) => {
    const hit = editableFieldAt(canvas.surface, doc, point)
    if (hit) editWord(store, hit)
  })
  const stopPresses = listenForLongPresses(
    root,
    pressToEdit(canvas, doc, store),
  )
  return () => {
    stopClicks()
    stopPresses()
  }
}

/** The node's field native names by its index path, by the `data-richtext-field` path the page edits by; null where the document holds none. */
function pageField(
  doc: Doc,
  { target, fieldPath }: DocumentField,
): FieldKey | null {
  if (target.kind !== 'node') return null
  const { nodeId } = target
  const domPath = fieldDomPath(doc, nodeId, fieldPath)
  return domPath && doc.getRichTextFragment(nodeId, domPath)
    ? { nodeId, fieldPath: domPath }
    : null
}

function canvasHost(
  canvas: CanvasValue,
  doc: Doc,
  store: RichtextStore,
): RichtextHost {
  return {
    active: () => activeField(store),
    activate({ field: named, initialSelection }) {
      const field = pageField(doc, named)
      if (!field) return false
      const placed = placeSelection(canvas, field, initialSelection)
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
 * double click or a long press edits the field under it with the word there
 * selected, native's `richtext.*` messages edit and format fields, and editing
 * ends when editing turns off, the field goes away or is replaced, or its
 * frame goes away.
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
    const { target } = store.getState()
    if (target && !canvas.frames.some(({ id }) => id === target.frameId))
      deactivate(store)
  }, [canvas.frames, store])
  useEffect(() => {
    const root = canvas.rootRef.current
    if (!root || readOnly || !inPlace) return
    return listenForEditGestures(canvas, doc, store, root)
  }, [canvas, doc, store, readOnly, inPlace])
  const host = useMemo(
    () => canvasHost(canvas, doc, store),
    [canvas, doc, store],
  )
  useRichtextBridge(host)
}
