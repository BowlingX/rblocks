import type { FrameSurface } from '@rblocks/core/internal/editor/frame-surface.js'

import { type PageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { getRichTextAtPoint } from '@rblocks/core/internal/editor/event-layer/richtext-detection.js'
import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { liveEditorIn } from '@rblocks/core/internal/tiptap/toolbar-model/live-editor.js'

import type { Point, Rect } from '#protocol'

import { nodeHitAt } from '#canvas/node-at-point.js'
import { fieldElementIn } from '#canvas/node-rects.js'

import type { FieldKey, PlacedField } from './richtext-store.js'

const EDITABLE_FIELD = '[data-richtext-field]:not([data-richtext-empty])'

/** Whether a frame's document renders a node's richtext field to edit in place: one with content, outside a symbol. */
export function isEditableIn(
  frameDocument: Document | null | undefined,
  key: FieldKey,
) {
  return fieldElementIn(frameDocument, key)?.matches(EDITABLE_FIELD) ?? false
}

/** The editor of a node's richtext field in a frame's document; null where it renders none. */
export function fieldEditorIn(
  frameDocument: Document | null | undefined,
  key: FieldKey,
) {
  const field = fieldElementIn(frameDocument, key)
  return field && liveEditorIn(field)
}

function fieldHitAt(
  surface: FrameSurface,
  doc: PageDocument<SchemaRegistry>,
  point: Point,
) {
  const hit = nodeHitAt(surface, doc, point)
  if (!hit || hit.isSymbol) return null
  const field = getRichTextAtPoint(hit.hit)
  return field && { field, hit: hit.hit }
}

/** The richtext field to edit under a point in the page's CSS pixels, with its frame's document and the point in its frame. */
export function editableFieldAt(
  surface: FrameSurface,
  doc: PageDocument<SchemaRegistry>,
  point: Point,
) {
  const found = fieldHitAt(surface, doc, point)
  const frameDocument = found?.hit.iframe.contentDocument
  if (!found || !isEditableIn(frameDocument, found.field)) return null
  const { field, hit } = found
  const placed: PlacedField = {
    frameId: field.iframeId,
    nodeId: field.nodeId,
    fieldPath: field.fieldPath,
  }
  return {
    field: placed,
    frameDocument,
    local: { x: hit.iframeX, y: hit.iframeY },
  }
}

interface Edges {
  left: number
  top: number
  right: number
  bottom: number
}

function clips(style: CSSStyleDeclaration) {
  return style.overflowX !== 'visible' || style.overflowY !== 'visible'
}

function clipOf(parent: Element, view: Window) {
  return clips(view.getComputedStyle(parent))
    ? parent.getBoundingClientRect()
    : null
}

function* ancestorsBelowBody(element: Element) {
  const { body } = element.ownerDocument
  for (
    let parent = element.parentElement;
    parent && parent !== body;
    parent = parent.parentElement
  ) {
    yield parent
  }
}

function clippingEdges(element: Element): Edges[] {
  const view = element.ownerDocument.defaultView
  if (!view) return []
  return [...ancestorsBelowBody(element)].flatMap(
    (parent) => clipOf(parent, view) ?? [],
  )
}

function intersect(a: Edges, b: Edges): Edges {
  return {
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  }
}

function isEmpty({ left, top, right, bottom }: Edges) {
  return right <= left || bottom <= top
}

function visibleRect(element: Element): Rect | null {
  const own = getElementRect(element)
  if (isEmpty(own)) return null
  const { left, top, right, bottom } = clippingEdges(element).reduce(
    (edges, clip) => intersect(edges, clip),
    own,
  )
  if (isEmpty({ left, top, right, bottom })) return null
  return { x: left, y: top, width: right - left, height: bottom - top }
}

interface VisibleField extends FieldKey {
  rect: Rect
}

function fieldKeyOf(field: Element): FieldKey | null {
  const nodeId = field.closest<HTMLElement>('[data-node-id]')?.dataset['nodeId']
  const fieldPath =
    field.closest<HTMLElement>(EDITABLE_FIELD)?.dataset['richtextField']
  return nodeId && fieldPath ? { nodeId, fieldPath } : null
}

function visibleField(field: Element): VisibleField | null {
  const key = field.matches(EDITABLE_FIELD) && fieldKeyOf(field)
  if (!key) return null
  const rect = visibleRect(field)
  return rect && { ...key, rect }
}

/** The field to edit in place that `target` is in, in the frame `frameId`. */
export function editableFieldOf(
  target: Element,
  frameId: string,
): PlacedField | null {
  const field = target.closest(EDITABLE_FIELD)
  const key = field && fieldKeyOf(field)
  return key && { frameId, ...key }
}

/** One field of a frame's document, when it can be edited in place and shows. */
export function visibleFieldIn(frameDocument: Document, key: FieldKey) {
  const field = fieldElementIn(frameDocument, key)
  return field ? visibleField(field) : null
}
