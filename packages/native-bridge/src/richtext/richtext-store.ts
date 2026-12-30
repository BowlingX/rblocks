import type {
  RichTextActivationChromeProps,
  RichTextInitialSelection,
} from '@rblocks/core/cms'

import { focusEditorAt } from '@rblocks/core/internal/cms/renderer/use-activated-editor.js'
import { createStore } from 'zustand/vanilla'

import type { Overlay, Point, Rect } from '#protocol'

import type { ToolField } from './tool-model.js'

import { containsPoint } from './geometry.js'

/** The editor of a rendered richtext field. */
export type FieldEditor = RichTextActivationChromeProps['editor']

/** A richtext field of a node; the page edits by its `data-richtext-field` path and names it to native by its index path. */
export interface FieldKey {
  nodeId: string
  fieldPath: string
}

/** A richtext field in one canvas frame. */
export interface PlacedField extends FieldKey {
  frameId: string
}

export interface RichtextTarget extends PlacedField {
  /** Where the caret goes once the field activates, in the frame's coordinates. */
  initialSelection: RichTextInitialSelection
}

interface PressedField extends PlacedField {
  stage: NonNullable<Overlay['textFields'][number]['press']>
}

export interface ActiveEditor {
  editor: FieldEditor
  field: ToolField
}

export interface RichtextState {
  /** The field edited in place; null while none is. */
  target: RichtextTarget | null
  /** The editor of the target once its field mounted it. */
  editor: FieldEditor | null
  field: ToolField | null
  /** The target's box in world coordinates, as the overlay last measured it. */
  fieldRect: Rect | null
  /** The field under the pointer while none is edited, with pointer input. */
  hovered: PlacedField | null
  pressed: PressedField | null
}

export function createRichtextStore() {
  return createStore<RichtextState>()(() => ({
    target: null,
    editor: null,
    field: null,
    fieldRect: null,
    hovered: null,
    pressed: null,
  }))
}

export type RichtextStore = ReturnType<typeof createRichtextStore>

function sameField(a: FieldKey | null, b: FieldKey | null) {
  return a?.nodeId === b?.nodeId && a?.fieldPath === b?.fieldPath
}

/** Whether two fields are the same field in the same frame. */
export function samePlacement(a: PlacedField | null, b: PlacedField | null) {
  return a?.frameId === b?.frameId && sameField(a, b)
}

/** The field being edited with its editor; null until that mounted. */
export function activeField(store: RichtextStore) {
  const { target, editor, field } = store.getState()
  return target && editor && field ? { target, editor, field } : null
}

/** Edits `target` in place, replacing the field edited so far. */
export function activate(store: RichtextStore, target: RichtextTarget) {
  store.setState({ target, hovered: null, pressed: null })
}

/** Ends inline editing. */
export function deactivate(store: RichtextStore) {
  if (store.getState().target) store.setState({ target: null, fieldRect: null })
}

/** Hands the store the editor of the field `key` names while it is the target; returns the release. */
export function attachEditor(
  store: RichtextStore,
  key: FieldKey,
  { editor, field }: ActiveEditor,
) {
  if (!sameField(store.getState().target, key)) return () => {}
  store.setState({ editor, field })
  return () => {
    if (store.getState().editor === editor) {
      store.setState({ editor: null, field: null })
    }
  }
}

/** Moves the caret of `placed` to `selection` when it is the field being edited; false when it is not. */
export function refocus(
  store: RichtextStore,
  placed: PlacedField,
  selection: RichTextInitialSelection,
) {
  const active = activeField(store)
  if (!active || !samePlacement(active.target, placed)) return false
  focusEditorAt(active.editor, selection)
  return true
}

/** Records the hovered field, keeping the store alone when it did not change. */
export function setHovered(store: RichtextStore, hovered: PlacedField | null) {
  if (!samePlacement(store.getState().hovered, hovered)) {
    store.setState({ hovered })
  }
}

export function setPressed(store: RichtextStore, pressed: PressedField | null) {
  store.setState({ pressed })
}

/**
 * Lets the edited field claim a world point before the
 * canvas selects there: true inside it, which the editor handles itself;
 * outside it, editing ends and the canvas goes on.
 */
export function claimPoint(store: RichtextStore, point: Point) {
  const { fieldRect } = store.getState()
  if (fieldRect && containsPoint(fieldRect, point)) return true
  deactivate(store)
  return false
}
