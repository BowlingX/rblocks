import { editingFieldElement } from '@rblocks/core/internal/editor/presence/remote-editing/measure-editing-targets.js'
import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { attributeSelector } from '@rblocks/core/internal/utils/attribute-selector/index.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import {
  getRenderedScale,
  type ScreenRect,
  type Transform,
} from '@rblocks/core/ui/canvas'

import type { Overlay, Point, Rect } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

import { worldTransform } from './canvas-store.js'
import { viewRect } from './page-scale.js'

type FrameRect = Overlay['selection'][number]['rects'][number]

type MeasuredCanvas = Pick<
  CanvasValue,
  'frames' | 'surface' | 'store' | 'placements'
>

interface FrameMeasure {
  offset: Point | null
  reads: Map<string, unknown>
}

/** Projects a rect in a frame's coordinates into the page's CSS pixels. */
export type FrameProjection = (local: Rect) => Rect

/** What one read found in a frame, with the projection out of it. */
export interface FrameRead<T> {
  frameId: string
  value: T
  project: FrameProjection
}

function rounded(value: number) {
  return Math.round(value * 100) / 100
}

/** The iframe of a canvas frame; null while it is not mounted. */
export function iframeOf(canvas: MeasuredCanvas, frameId: string) {
  return canvas.surface.iframes.get(frameId)?.iframeRef.current ?? null
}

/** The document of a canvas frame; null while it is not mounted. */
export function frameDocumentOf(canvas: MeasuredCanvas, frameId: string) {
  return iframeOf(canvas, frameId)?.contentDocument ?? null
}

function frameOffset(canvas: MeasuredCanvas, frameId: string): Point | null {
  const iframe = iframeOf(canvas, frameId)
  const placement = canvas.placements.get(frameId)
  if (!iframe || !placement) return null
  const box = placement.getBoundingClientRect()
  const scale = getRenderedScale(placement, box)
  const frameBox = iframe.getBoundingClientRect()
  return {
    x: (frameBox.left - box.left) / scale,
    y: (frameBox.top - box.top) / scale,
  }
}

/** A DOM rect as a protocol rect. */
export function rectOf({ left, top, width, height }: DOMRect): Rect {
  return { x: left, y: top, width, height }
}

/** The element of a node in a frame's document. */
export function nodeElementIn(frameDocument: Document, nodeId: string) {
  return frameDocument.querySelector(attributeSelector('data-node-id', nodeId))
}

/** A node's richtext field element in a frame's document, by its `data-richtext-field` path; null where it does not render. */
export function fieldElementIn(
  frameDocument: Document | null | undefined,
  { nodeId, fieldPath }: { nodeId: string; fieldPath: string },
) {
  const node = frameDocument && nodeElementIn(frameDocument, nodeId)
  return node ? editingFieldElement(node, fieldPath) : null
}

function locateNode(nodeId: string) {
  return (frameDocument: Document) => {
    const element = nodeElementIn(frameDocument, nodeId)
    return element && rectOf(getElementRect(element))
  }
}

function projectionWith(
  offset: Point,
  origin: Point,
  { x, y, scale }: Transform,
): FrameProjection {
  return (local) => ({
    x: rounded((origin.x + offset.x + local.x) * scale + x),
    y: rounded((origin.y + offset.y + local.y) * scale + y),
    width: rounded(local.width * scale),
    height: rounded(local.height * scale),
  })
}

function placementWith(
  canvas: MeasuredCanvas,
  frameId: string,
  offset: Point | null,
) {
  const state = canvas.store.getState()
  const origin = state.origins[frameId]
  return offset && origin
    ? { offset, origin, transform: worldTransform(state) }
    : null
}

/** Where a frame sits under the current camera: its offset in its placement, its origin on the canvas and the camera; null while it is not placed. */
export function framePlacement(canvas: MeasuredCanvas, frameId: string) {
  return placementWith(canvas, frameId, frameOffset(canvas, frameId))
}

/** Projects out of a frame under the current camera; null while the frame is not placed. */
export function frameProjection(
  canvas: MeasuredCanvas,
  frameId: string,
): FrameProjection | null {
  const placement = framePlacement(canvas, frameId)
  return (
    placement &&
    projectionWith(placement.offset, placement.origin, placement.transform)
  )
}

/** A point in the page's CSS pixels in a frame's coordinates under the current camera; null while the frame is not placed. */
export function frameLocalPoint(
  canvas: MeasuredCanvas,
  frameId: string,
  { x, y }: Point,
): Point | null {
  const placement = framePlacement(canvas, frameId)
  if (!placement) return null
  const { offset, origin, transform } = placement
  return {
    x: (x - transform.x) / transform.scale - origin.x - offset.x,
    y: (y - transform.y) / transform.scale - origin.y - offset.y,
  }
}

/**
 * Reads in the frames' documents, each read once per frame and then projected
 * through the camera until `forget` drops what was read in a frame, or in all
 * without one; gives the rects of nodes in the page's CSS pixels.
 */
export function createNodeRectCache(canvas: MeasuredCanvas) {
  const measures = new Map<string, FrameMeasure>()
  const measureOf = (frameId: string) => {
    const measure = getOrCreate(measures, frameId, () => ({
      offset: null,
      reads: new Map(),
    }))
    measure.offset ??= frameOffset(canvas, frameId)
    return measure
  }
  const readIn = <T>(
    frameId: string,
    key: string,
    read: (frameDocument: Document) => T | null,
  ) =>
    getOrCreate(measureOf(frameId).reads, key, () => {
      const frameDocument = frameDocumentOf(canvas, frameId)
      return frameDocument ? read(frameDocument) : null
    }) as T | null
  const inFrame = <T>(
    frameId: string,
    key: string,
    read: (frameDocument: Document) => T | null,
  ): FrameRead<T> | null => {
    const value = readIn(frameId, key, read)
    const placement = placementWith(canvas, frameId, measureOf(frameId).offset)
    if (value === null || !placement) return null
    const { offset, origin, transform } = placement
    return {
      frameId,
      value,
      project: projectionWith(offset, origin, transform),
    }
  }
  const inFrames = <T>(
    key: string,
    read: (frameDocument: Document) => T | null,
  ): FrameRead<T>[] =>
    canvas.frames.flatMap(({ id }) => inFrame(id, key, read) ?? [])
  const rectsOf = (
    key: string,
    locate: (frameDocument: Document) => Rect | null,
  ): FrameRect[] =>
    inFrames(key, locate).map(({ frameId, value, project }) => ({
      frameId,
      rect: project(value),
    }))
  return {
    of: (nodeId: string) => rectsOf(nodeId, locateNode(nodeId)),
    inFrame,
    inFrames,
    forget(frameId?: string) {
      if (frameId === undefined) measures.clear()
      else measures.delete(frameId)
    },
  }
}

export type NodeRectCache = ReturnType<typeof createNodeRectCache>

/** The rects of `nodeId` in web view coordinates, read now. */
export function nodeScreenRects(
  canvas: MeasuredCanvas,
  nodeId: string,
): ScreenRect[] {
  const { pageScale } = canvas.store.getState()
  return createNodeRectCache(canvas)
    .of(nodeId)
    .map(({ rect }) => {
      const { x, y, width, height } = viewRect(rect, pageScale)
      return { left: x, top: y, width, height }
    })
}
