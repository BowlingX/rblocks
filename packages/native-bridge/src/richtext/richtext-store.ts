import type {
  RichTextActivationChromeProps,
  RichTextInitialSelection,
} from '@rblocks/core/cms'

import { createStore } from 'zustand/vanilla'

import type { Point, Rect } from '#protocol'

import { containsPoint } from './geometry.js'

/** The editor of a rendered richtext field. */
export type FieldEditor = RichTextActivationChromeProps['editor']

/** A richtext field of a node, by its `data-richtext-field` path. */
export interface FieldKey {
  nodeId: string
  fieldPath: string
}

/** A richtext field in one canvas frame; the full screen editor has none. */
export interface PlacedField extends FieldKey {
  frameId: string | null
}

export interface RichtextTarget extends PlacedField {
  /** Where the caret goes once the field activates, in the frame's coordinates. */
  initialSelection: RichTextInitialSelection
}

export interface RichtextState {
  /** The field edited in place; null while none is. */
  target: RichtextTarget | null
  /** The editor of the target once its field mounted it. */
  editor: FieldEditor | null
  /** The target's box in web view coordinates, as the overlay last measured it. */
  fieldRect: Rect | null
  /** The field under the pointer while none is edited, with pointer input. */
  hovered: PlacedField | null
}

export function createRichtextStore(target: RichtextTarget | null = null) {
  return createStore<RichtextState>()(() => ({
    target,
    editor: null,
    fieldRect: null,
    hovered: null,
  }))
}

export type RichtextStore = ReturnType<typeof createRichtextStore>

export function sameField(a: FieldKey | null, b: FieldKey | null) {
  return a?.nodeId === b?.nodeId && a?.fieldPath === b?.fieldPath
}

/** The field being edited and its editor; null until its editor mounted. */
export function activeField(store: RichtextStore) {
  const { target, editor } = store.getState()
  return target && editor ? { target, editor } : null
}

/** Edits `target` in place, replacing the field edited so far. */
export function activate(store: RichtextStore, target: RichtextTarget) {
  store.setState({ target, hovered: null })
}

/** Ends inline editing. */
export function deactivate(store: RichtextStore) {
  if (store.getState().target) store.setState({ target: null, fieldRect: null })
}

/** Hands the store the editor of `field` while it is the target; returns the release. */
export function attachEditor(
  store: RichtextStore,
  field: FieldKey,
  editor: FieldEditor,
) {
  if (!sameField(store.getState().target, field)) return () => {}
  store.setState({ editor })
  return () => {
    if (store.getState().editor === editor) store.setState({ editor: null })
  }
}

/** Records the hovered field, keeping the store alone when it did not change. */
export function setHovered(store: RichtextStore, hovered: PlacedField | null) {
  const current = store.getState().hovered
  if (current?.frameId === hovered?.frameId && sameField(current, hovered)) {
    return
  }
  store.setState({ hovered })
}

/**
 * Lets the edited field claim a point in web view coordinates before the
 * canvas selects there: true inside it, which the editor handles itself;
 * outside it, editing ends and the canvas goes on.
 */
export function claimPoint(store: RichtextStore, point: Point) {
  const { target, fieldRect } = store.getState()
  if (!target) return false
  if (fieldRect && containsPoint(fieldRect, point)) return true
  deactivate(store)
  return false
}
