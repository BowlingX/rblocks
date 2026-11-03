'use client'

import { useEffect } from 'react'

import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { isEqual } from 'es-toolkit'

import type { Configure, Overlay, Rect } from '#protocol'

import { type CanvasValue } from '#canvas'
import {
  frameProjection,
  type NodeRectCache,
  rectOf,
} from '#canvas/node-rects.js'

import { visibleFieldIn, visibleFields } from './frame-fields.js'
import {
  activeField,
  type FieldEditor,
  type PlacedField,
  type RichtextState,
  type RichtextStore,
} from './richtext-store.js'
import { selectionRect } from './selection-rect.js'
import { onToolStateChange } from './tool-model.js'

/** What the overlay shows of inline richtext editing. */
export type RichtextOverlay = Pick<Overlay, 'textFields' | 'richtext'>

type EditedField = NonNullable<Overlay['richtext']>

type TextFieldHint = Overlay['textFields'][number]

function editedField(
  canvas: CanvasValue,
  { target, editor }: { target: PlacedField; editor: FieldEditor },
): EditedField | null {
  const { frameId, nodeId, fieldPath } = target
  const project = frameId === null ? null : frameProjection(canvas, frameId)
  if (!frameId || !project) return null
  return {
    nodeId,
    fieldPath,
    frameId,
    field: project(rectOf(getElementRect(editor.view.dom))),
    selection: project(selectionRect(editor)),
  }
}

function inView({ x, y, width, height }: Rect) {
  return x < innerWidth && y < innerHeight && x + width > 0 && y + height > 0
}

function fieldsInView(rects: NodeRectCache): TextFieldHint[] {
  return rects
    .inFrames('textFields', visibleFields)
    .flatMap(({ frameId, value, project }) =>
      value.map(({ nodeId, fieldPath, rect }) => ({
        nodeId,
        fieldPath,
        frameId,
        rect: project(rect),
      })),
    )
    .filter(({ rect }) => inView(rect))
}

function hoveredField(
  rects: NodeRectCache,
  hovered: PlacedField | null,
): TextFieldHint[] {
  if (!hovered?.frameId) return []
  const key = `textField\u0000${hovered.nodeId}\u0000${hovered.fieldPath}`
  return rects
    .inFrames(key, (frameDocument) => visibleFieldIn(frameDocument, hovered))
    .filter(({ frameId }) => frameId === hovered.frameId)
    .map(({ frameId, value, project }) => ({
      nodeId: value.nodeId,
      fieldPath: value.fieldPath,
      frameId,
      rect: project(value.rect),
    }))
}

function publishFieldRect(store: RichtextStore, fieldRect: Rect | null) {
  if (!isEqual(store.getState().fieldRect, fieldRect)) {
    store.setState({ fieldRect })
  }
}

function measureEdited(
  canvas: CanvasValue,
  store: RichtextStore,
): RichtextOverlay {
  const active = activeField(store)
  const richtext = active && editedField(canvas, active)
  publishFieldRect(store, richtext?.field ?? null)
  return { textFields: [], richtext }
}

function textFieldHints(
  rects: NodeRectCache,
  hovered: PlacedField | null,
  input: Configure['input'],
) {
  return input === 'touch' ? fieldsInView(rects) : hoveredField(rects, hovered)
}

/**
 * The overlay's part of inline richtext editing, measured now: the edited
 * field and its selection, which the mask and the canvas's hit tests then
 * follow; while none is edited, the field under the pointer or with touch
 * every field in view.
 */
export function measureRichtextOverlay(
  canvas: CanvasValue,
  store: RichtextStore,
  rects: NodeRectCache,
  input: Configure['input'],
): RichtextOverlay {
  const { target, hovered } = store.getState()
  if (target) return measureEdited(canvas, store)
  return { textFields: textFieldHints(rects, hovered, input), richtext: null }
}

function measuredChange(state: RichtextState, previous: RichtextState) {
  return (
    state.target !== previous.target ||
    state.editor !== previous.editor ||
    state.hovered !== previous.hovered
  )
}

/** Calls `invalidate` whenever what the overlay shows of richtext editing may have changed, the edited field's selection included. */
export function useRichtextChanges(
  store: RichtextStore,
  invalidate: () => void,
) {
  useEffect(() => {
    let stopEditor: (() => void) | null = null
    const follow = (editor: FieldEditor | null) => {
      stopEditor?.()
      stopEditor = editor && onToolStateChange(editor, invalidate)
    }
    follow(store.getState().editor)
    const stop = store.subscribe((state, previous) => {
      if (state.editor !== previous.editor) follow(state.editor)
      if (measuredChange(state, previous)) invalidate()
    })
    return () => {
      stop()
      stopEditor?.()
    }
  }, [store, invalidate])
}
