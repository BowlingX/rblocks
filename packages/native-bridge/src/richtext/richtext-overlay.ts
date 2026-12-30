'use client'

import { useEffect } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { fieldIndexPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { isEqual } from 'es-toolkit'

import type { Overlay } from '#protocol'

import { type NodeRectCache, rectOf } from '#canvas/node-rects.js'

import { measureContent, placeContent } from './content-layout.js'
import { visibleFieldIn } from './frame-fields.js'
import {
  activeField,
  type FieldEditor,
  type FieldKey,
  type PlacedField,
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

/** The frame's observer tells nothing of a table's sideways scroll. */
function tableOffsets({ view }: FieldEditor) {
  return [...view.dom.children].map(({ scrollLeft }) => scrollLeft).join()
}

function editedField(
  rects: NodeRectCache,
  { target, editor }: { target: PlacedField; editor: FieldEditor },
): EditedField | null {
  const { frameId, nodeId, fieldPath } = target
  const read = rects.inFrame(
    frameId,
    `edited\u0000${stateIdOf(editor.state)}\u0000${tableOffsets(editor)}`,
    () => ({
      field: rectOf(getElementRect(editor.view.dom)),
      selection: selectionRect(editor),
      content: measureContent(editor),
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
    content: placeContent(value.content, project),
    ...caretOf(editor),
  }
}

function shownRect(
  rects: NodeRectCache,
  { frameId, nodeId, fieldPath }: PlacedField,
) {
  const read = rects.inFrame(
    frameId,
    `textField\u0000${nodeId}\u0000${fieldPath}`,
    (frameDocument) => visibleFieldIn(frameDocument, { nodeId, fieldPath }),
  )
  return read
    ? { frameId: read.frameId, rect: read.project(read.value.rect) }
    : null
}

function fieldHint(
  doc: Doc,
  rects: NodeRectCache,
  field: PlacedField,
  press: TextFieldHint['press'],
): TextFieldHint[] {
  const shown = shownRect(rects, field)
  const { nodeId, fieldPath } = field
  const hint = shown && indexed(doc, { nodeId, fieldPath, ...shown, press })
  return hint ? [hint] : []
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
) {
  const hinted = pressed ?? hovered
  return hinted ? fieldHint(doc, rects, hinted, pressed?.stage) : []
}

/**
 * The overlay's part of inline richtext editing, measured now and named by
 * index paths: the edited field and its selection, which the mask and the
 * canvas's hit tests then follow, and whether its selection is a caret and it
 * has the focus; the field a long press is on, else the hovered one.
 */
export function measureRichtextOverlay(
  doc: Doc,
  store: RichtextStore,
  rects: NodeRectCache,
): RichtextOverlay {
  const state = store.getState()
  return {
    textFields: textFieldHints(doc, rects, state),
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

function followEditor(editor: FieldEditor, invalidate: () => void) {
  const stop = onToolStateChange(editor, invalidate)
  const { dom } = editor.view
  const options = { capture: true, passive: true }
  dom.addEventListener('scroll', invalidate, options)
  return () => {
    stop()
    dom.removeEventListener('scroll', invalidate, options)
  }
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
      stopEditor = editor && followEditor(editor, invalidate)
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
