'use client'

import { useEffect } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { fieldIndexPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { isEqual } from 'es-toolkit'

import type { Configure, Overlay, Rect } from '#protocol'

import {
  type FrameRead,
  type NodeRectCache,
  rectOf,
} from '#canvas/node-rects.js'

import {
  type VisibleField,
  visibleFieldIn,
  visibleFields,
} from './frame-fields.js'
import {
  activeField,
  type FieldEditor,
  type FieldKey,
  type PlacedField,
  type RichtextState,
  type RichtextStore,
} from './richtext-store.js'
import { selectionRect } from './selection-rect.js'
import { type CaretReport, onToolStateChange } from './tool-model.js'

/** What the overlay shows of inline richtext editing. */
export type RichtextOverlay = Pick<Overlay, 'textFields' | 'richtext'>

type EditedField = NonNullable<Overlay['richtext']>

type TextFieldHint = Overlay['textFields'][number]

type Doc = PageDocument<SchemaRegistry>

function indexed<T extends FieldKey>(doc: Doc, field: T): T | null {
  const fieldPath = fieldIndexPath(doc, field.nodeId, field.fieldPath)
  return fieldPath === null ? null : { ...field, fieldPath }
}

const stateIds = new WeakMap<object, number>()

let lastStateId = 0

function stateIdOf(state: object) {
  return getOrCreate(stateIds, state, () => ++lastStateId)
}

function editedField(
  rects: NodeRectCache,
  { target, editor }: { target: PlacedField; editor: FieldEditor },
  caret: CaretReport,
): EditedField | null {
  const { frameId, nodeId, fieldPath } = target
  if (!frameId) return null
  const read = rects.inFrame(
    frameId,
    `edited\u0000${stateIdOf(editor.state)}`,
    () => ({
      field: rectOf(getElementRect(editor.view.dom)),
      selection: selectionRect(editor),
    }),
  )
  if (!read) return null
  const { value, project } = read
  return {
    nodeId,
    fieldPath,
    frameId,
    field: project(value.field),
    selection: project(value.selection),
    ...caret(editor),
  }
}

function inView({ x, y, width, height }: Rect) {
  return x < innerWidth && y < innerHeight && x + width > 0 && y + height > 0
}

function hintOf(
  doc: Doc,
  { frameId, value, project }: FrameRead<VisibleField>,
): TextFieldHint[] {
  const field = indexed(doc, value)
  if (!field) return []
  const { nodeId, fieldPath, rect } = field
  return [{ nodeId, fieldPath, frameId, rect: project(rect) }]
}

function fieldsInView(doc: Doc, rects: NodeRectCache): TextFieldHint[] {
  return rects
    .inFrames('textFields', visibleFields)
    .flatMap((read) =>
      read.value.flatMap((value) => hintOf(doc, { ...read, value })),
    )
    .filter(({ rect }) => inView(rect))
}

function hoveredField(
  doc: Doc,
  rects: NodeRectCache,
  hovered: PlacedField | null,
): TextFieldHint[] {
  if (!hovered?.frameId) return []
  const read = rects.inFrame(
    hovered.frameId,
    `textField\u0000${hovered.nodeId}\u0000${hovered.fieldPath}`,
    (frameDocument) => visibleFieldIn(frameDocument, hovered),
  )
  return read ? hintOf(doc, read) : []
}

function publishFieldRect(store: RichtextStore, richtext: EditedField | null) {
  const fieldRect = richtext?.field ?? null
  if (!isEqual(store.getState().fieldRect, fieldRect)) {
    store.setState({ fieldRect })
  }
}

function measureEdited(
  doc: Doc,
  rects: NodeRectCache,
  store: RichtextStore,
  caret: CaretReport,
): RichtextOverlay {
  const active = activeField(store)
  const edited = active && editedField(rects, active, caret)
  const richtext = edited && indexed(doc, edited)
  publishFieldRect(store, richtext)
  return { textFields: [], richtext }
}

function textFieldHints(
  doc: Doc,
  rects: NodeRectCache,
  hovered: PlacedField | null,
  input: Configure['input'],
) {
  return input === 'touch'
    ? fieldsInView(doc, rects)
    : hoveredField(doc, rects, hovered)
}

/**
 * The overlay's part of inline richtext editing, measured now and named by
 * index paths: the edited
 * field and its selection, which the mask and the canvas's hit tests then
 * follow, with what `caret` reports; while none is edited, the field under
 * the pointer or with touch every field in view.
 */
export function measureRichtextOverlay(
  doc: Doc,
  store: RichtextStore,
  rects: NodeRectCache,
  { input, caret }: { input: Configure['input']; caret: CaretReport },
): RichtextOverlay {
  const { target, hovered } = store.getState()
  if (target) return measureEdited(doc, rects, store, caret)
  return {
    textFields: textFieldHints(doc, rects, hovered, input),
    richtext: null,
  }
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
