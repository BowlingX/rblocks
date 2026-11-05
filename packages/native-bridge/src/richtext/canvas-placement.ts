import {
  type CaretSelection,
  focusEditorAt,
} from '@rblocks/core/internal/cms/renderer/use-activated-editor.js'

import type { Point } from '#protocol'

import { type CanvasValue } from '#canvas'
import { frameDocumentOf, frameLocalPoint } from '#canvas/node-rects.js'

import { isEditableIn } from './frame-fields.js'
import { containsPoint } from './geometry.js'
import {
  activate,
  type FieldEditor,
  type FieldKey,
  refocus,
  type RichtextStore,
  type RichtextTarget,
} from './richtext-store.js'

function editableFrames(canvas: CanvasValue, field: FieldKey) {
  return canvas.frames
    .map(({ id }) => id)
    .filter((frameId) => isEditableIn(frameDocumentOf(canvas, frameId), field))
}

function insideFrame(canvas: CanvasValue, frameId: string, point: Point) {
  const root = frameDocumentOf(canvas, frameId)?.documentElement
  return (
    !!root &&
    containsPoint(
      { x: 0, y: 0, width: root.scrollWidth, height: root.scrollHeight },
      point,
    )
  )
}

function placedAt(canvas: CanvasValue, frameIds: string[], point: Point) {
  const placed = frameIds.flatMap((frameId) => {
    const local = frameLocalPoint(canvas, frameId, point)
    return local ? [{ frameId, initialSelection: local }] : []
  })
  return (
    placed.find(({ frameId, initialSelection }) =>
      insideFrame(canvas, frameId, initialSelection),
    ) ??
    placed[0] ??
    null
  )
}

/** The frame to edit a field in and where its caret goes there: under a point the frame that shows it, else the first that renders the field. */
export function placeSelection(
  canvas: CanvasValue,
  field: FieldKey,
  selection: CaretSelection,
) {
  const frameIds = editableFrames(canvas, field)
  if (typeof selection === 'object')
    return placedAt(canvas, frameIds, selection)
  const [frameId] = frameIds
  return frameId ? { frameId, initialSelection: selection } : null
}

/** Edits `target`, or moves the caret when its field is edited already; given its `editor`, it focuses within the gesture, as iOS raises the keyboard only then. */
export function startEditing(
  store: RichtextStore,
  target: RichtextTarget,
  editor?: FieldEditor | null,
) {
  if (refocus(store, target, target.initialSelection)) return
  activate(store, target)
  if (!editor) return
  editor.setEditable(true)
  focusEditorAt(editor, target.initialSelection)
}
