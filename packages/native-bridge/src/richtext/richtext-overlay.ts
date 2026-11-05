'use client'

import { useEffect } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { fieldIndexPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { isEqual } from 'es-toolkit'

import type { Overlay } from '#protocol'

import { useBridge, useNativeCapability } from '#bridge'
import {
  type FrameRead,
  type NodeRectCache,
  rectOf,
} from '#canvas/node-rects.js'

import { type VisibleField, visibleFieldIn } from './frame-fields.js'
import {
  activeField,
  type FieldEditor,
  type FieldKey,
  type PlacedField,
  type PressStage,
  type RichtextState,
  type RichtextStore,
} from './richtext-store.js'
import { selectionRect } from './selection-rect.js'
import { caretOf, onToolStateChange } from './tool-model.js'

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
    ...caretOf(editor),
  }
}

function hintOf(
  doc: Doc,
  { frameId, value, project }: FrameRead<VisibleField>,
  press: PressStage | undefined,
): TextFieldHint[] {
  const field = indexed(doc, value)
  if (!field) return []
  const { nodeId, fieldPath, rect } = field
  return [{ nodeId, fieldPath, frameId, rect: project(rect), press }]
}

function fieldHint(
  doc: Doc,
  rects: NodeRectCache,
  field: PlacedField,
  press?: PressStage,
): TextFieldHint[] {
  if (!field.frameId) return []
  const read = rects.inFrame(
    field.frameId,
    `textField\u0000${field.nodeId}\u0000${field.fieldPath}`,
    (frameDocument) => visibleFieldIn(frameDocument, field),
  )
  return read ? hintOf(doc, read, press) : []
}

function publishFieldRect(store: RichtextStore, richtext: EditedField | null) {
  const fieldRect = richtext?.field ?? null
  if (!isEqual(store.getState().fieldRect, fieldRect)) {
    store.setState({ fieldRect })
  }
}

function measureEdited(doc: Doc, rects: NodeRectCache, store: RichtextStore) {
  const active = activeField(store)
  const edited = active && editedField(rects, active)
  const richtext = edited && indexed(doc, edited)
  publishFieldRect(store, richtext)
  return richtext
}

function textFieldHints(
  doc: Doc,
  rects: NodeRectCache,
  { pressed, hovered }: RichtextState,
  hoverHints: boolean,
) {
  if (pressed) return fieldHint(doc, rects, pressed, pressed.stage)
  return hoverHints && hovered ? fieldHint(doc, rects, hovered) : []
}

/** Whether the overlay hints at the field under the pointer: once native announced `richtext`, with pointer input. */
export function useHoverHints() {
  const { input } = useBridge().configure
  const inPlace = useNativeCapability('richtext')
  return inPlace && input === 'pointer'
}

/**
 * The overlay's part of inline richtext editing, measured now and named by
 * index paths: the edited field and its selection, which the mask and the
 * canvas's hit tests then follow, and whether its selection is a caret and it
 * has the focus; the field a long press is on, else with `hoverHints` the one
 * under the pointer.
 */
export function measureRichtextOverlay(
  doc: Doc,
  store: RichtextStore,
  rects: NodeRectCache,
  hoverHints: boolean,
): RichtextOverlay {
  const state = store.getState()
  return {
    textFields: textFieldHints(doc, rects, state, hoverHints),
    richtext: state.target ? measureEdited(doc, rects, store) : null,
  }
}

function measuredChange(state: RichtextState, previous: RichtextState) {
  return (
    state.target !== previous.target ||
    state.editor !== previous.editor ||
    state.hovered !== previous.hovered ||
    state.pressed !== previous.pressed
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
