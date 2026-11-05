import type {
  RichTextActivationChromeProps,
  RichTextInitialSelection,
} from '@rblocks/core/cms'
import type { ImageEditFeatures } from '@rblocks/core/internal/cms/assets/image-edit/index.js'

import { focusEditorAt } from '@rblocks/core/internal/cms/renderer/use-activated-editor.js'
import { createStore } from 'zustand/vanilla'

import type { Point, Rect, RichtextAssets } from '#protocol'

import { containsPoint } from './geometry.js'

/** The editor of a rendered richtext field. */
export type FieldEditor = RichTextActivationChromeProps['editor']

/** A richtext field of a node; the page edits by its `data-richtext-field` path and names it to native by its index path. */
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

/** How far a long press on a field got: held, it shows the field; ready, lifting edits it. */
export type PressStage = 'holding' | 'ready'

/** A field a long press is on. */
export interface PressedField extends PlacedField {
  stage: PressStage
}

/** What a field does with assets: the options `richtext.activated` announces, null for a field without any, and what the image edit dialog offers its images. */
export interface FieldAssets {
  announced: RichtextAssets | null
  edit: ImageEditFeatures
}

export interface RichtextState {
  /** The field edited in place; null while none is. */
  target: RichtextTarget | null
  /** The editor of the target once its field mounted it. */
  editor: FieldEditor | null
  /** What the target does with assets, beside its editor. */
  assets: FieldAssets | null
  /** The target's box in web view coordinates, as the overlay last measured it. */
  fieldRect: Rect | null
  /** The field under the pointer while none is edited, with pointer input. */
  hovered: PlacedField | null
  /** The field a long press with touch or a pen is on. */
  pressed: PressedField | null
}

export function createRichtextStore(target: RichtextTarget | null = null) {
  return createStore<RichtextState>()(() => ({
    target,
    editor: null,
    assets: null,
    fieldRect: null,
    hovered: null,
    pressed: null,
  }))
}

export type RichtextStore = ReturnType<typeof createRichtextStore>

export function sameField(a: FieldKey | null, b: FieldKey | null) {
  return a?.nodeId === b?.nodeId && a?.fieldPath === b?.fieldPath
}

/** Whether two fields are the same field in the same frame. */
export function samePlacement(a: PlacedField | null, b: PlacedField | null) {
  return a?.frameId === b?.frameId && sameField(a, b)
}

/** The field being edited, its editor and what it does with assets; null until its editor mounted. */
export function activeField(store: RichtextStore) {
  const { target, editor, assets } = store.getState()
  return target && editor && assets ? { target, editor, assets } : null
}

/** Edits `target` in place, replacing the field edited so far. */
export function activate(store: RichtextStore, target: RichtextTarget) {
  store.setState({ target, hovered: null, pressed: null })
}

/** Ends inline editing. */
export function deactivate(store: RichtextStore) {
  if (store.getState().target) store.setState({ target: null, fieldRect: null })
}

/** Hands the store the editor of `field` and its asset options while it is the target; returns the release. */
export function attachEditor(
  store: RichtextStore,
  field: FieldKey,
  editor: FieldEditor,
  assets: FieldAssets,
) {
  if (!sameField(store.getState().target, field)) return () => {}
  store.setState({ editor, assets })
  return () => {
    if (store.getState().editor === editor) {
      store.setState({ editor: null, assets: null })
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

/** Records how far a long press got, or with null that it ended. */
export function setPressed(store: RichtextStore, pressed: PressedField | null) {
  const previous = store.getState().pressed
  if (previous?.stage !== pressed?.stage || !samePlacement(previous, pressed)) {
    store.setState({ pressed })
  }
}

/** Whether a point in web view coordinates is inside the field being edited. */
export function editsAt(store: RichtextStore, point: Point) {
  const { target, fieldRect } = store.getState()
  return !!target && !!fieldRect && containsPoint(fieldRect, point)
}

/**
 * Lets the edited field claim a point in web view coordinates before the
 * canvas selects there: true inside it, which the editor handles itself;
 * outside it, editing ends and the canvas goes on.
 */
export function claimPoint(store: RichtextStore, point: Point) {
  if (editsAt(store, point)) return true
  deactivate(store)
  return false
}
