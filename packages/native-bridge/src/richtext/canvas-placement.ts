import type { RichTextInitialSelection } from '@rblocks/core/cms'

import { focusEditorAt } from '@rblocks/core/internal/cms/renderer/use-activated-editor.js'

import type { Point } from '#protocol'

import { type CanvasValue } from '#canvas'
import { frameLocalPoint } from '#canvas/node-rects.js'

import { fieldEditorIn } from './frame-fields.js'
import { containsPoint } from './geometry.js'
import {
  activate,
  activeField,
  type FieldKey,
  type RichtextStore,
  type RichtextTarget,
  sameField,
} from './richtext-store.js'

type Selection = Exclude<RichTextInitialSelection, { from: number }>

function frameDocumentOf(canvas: CanvasValue, frameId: string) {
  return canvas.surface.iframes.get(frameId)?.iframeRef.current?.contentDocument
}

function editableFrames(canvas: CanvasValue, field: FieldKey) {
  return canvas.frames
    .map(({ id }) => id)
    .filter((frameId) => fieldEditorIn(frameDocumentOf(canvas, frameId), field))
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
  selection: Selection,
) {
  const frameIds = editableFrames(canvas, field)
  if (typeof selection === 'object')
    return placedAt(canvas, frameIds, selection)
  const [frameId] = frameIds
  return frameId ? { frameId, initialSelection: selection } : null
}

/** Edits `target`, or moves the caret when its field is edited already. */
export function startEditing(store: RichtextStore, target: RichtextTarget) {
  const active = activeField(store)
  if (
    active &&
    active.target.frameId === target.frameId &&
    sameField(active.target, target)
  ) {
    focusEditorAt(active.editor, target.initialSelection)
    return
  }
  activate(store, target)
}
