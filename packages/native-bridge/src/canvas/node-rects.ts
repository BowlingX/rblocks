import {
  editingFieldElement,
  editingTargetRect,
} from '@rblocks/core/internal/editor/presence/remote-editing/measure-editing-targets.js'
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

type FrameRect = Overlay['selection'][number]['rects'][number]

type MeasuredCanvas = Pick<
  CanvasValue,
  'frames' | 'surface' | 'store' | 'placements'
>

interface FrameMeasure {
  offset: Point | null
  reads: Map<string, unknown>
}

/** Projects a rect in a frame's coordinates into web view coordinates. */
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

function iframeOf(canvas: MeasuredCanvas, frameId: string) {
  return canvas.surface.iframes.get(frameId)?.iframeRef.current ?? null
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

function locateNode(nodeId: string) {
  return (frameDocument: Document) => {
    const element = nodeElementIn(frameDocument, nodeId)
    return element && rectOf(getElementRect(element))
  }
}

function locateField(nodeId: string, domPath: string) {
  return (frameDocument: Document) => {
    const node = nodeElementIn(frameDocument, nodeId)
    if (!node) return null
    return rectOf(editingTargetRect(editingFieldElement(node, domPath), node))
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

/** Projects out of a frame under the current camera; null while the frame is not placed. */
export function frameProjection(
  canvas: MeasuredCanvas,
  frameId: string,
): FrameProjection | null {
  const offset = frameOffset(canvas, frameId)
  const { transform, origins } = canvas.store.getState()
  const origin = origins[frameId]
  return offset && origin ? projectionWith(offset, origin, transform) : null
}

/** A point in web view coordinates in a frame's coordinates under the current camera; null while the frame is not placed. */
export function frameLocalPoint(
  canvas: MeasuredCanvas,
  frameId: string,
  { x, y }: Point,
): Point | null {
  const offset = frameOffset(canvas, frameId)
  const { transform, origins } = canvas.store.getState()
  const origin = origins[frameId]
  if (!offset || !origin) return null
  return {
    x: (x - transform.x) / transform.scale - origin.x - offset.x,
    y: (y - transform.y) / transform.scale - origin.y - offset.y,
  }
}

/**
 * Reads in the frames' documents, each read once per frame and then projected
 * through the camera until `forget` drops what was read in a frame, or in all
 * without one; gives the rects of nodes and richtext fields in web view
 * coordinates.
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
      const frameDocument = iframeOf(canvas, frameId)?.contentDocument
      return frameDocument ? read(frameDocument) : null
    }) as T | null
  const inFrames = <T>(
    key: string,
    read: (frameDocument: Document) => T | null,
  ): FrameRead<T>[] => {
    const { transform, origins } = canvas.store.getState()
    return canvas.frames.flatMap(({ id }) => {
      const value = readIn(id, key, read)
      const { offset } = measureOf(id)
      const origin = origins[id]
      if (!offset || value === null || !origin) return []
      return [
        {
          frameId: id,
          value,
          project: projectionWith(offset, origin, transform),
        },
      ]
    })
  }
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
    /** The rendered content of a richtext field, by its `data-richtext-field` path; the node where the field is missing. */
    ofField: (nodeId: string, domPath: string) =>
      rectsOf(
        `field\u0000${nodeId}\u0000${domPath}`,
        locateField(nodeId, domPath),
      ),
    inFrames,
    forget(frameId?: string) {
      if (frameId === undefined) measures.clear()
      else measures.delete(frameId)
    },
  }
}

export type NodeRectCache = ReturnType<typeof createNodeRectCache>

/** The rects of `nodeId` as client rects, read now. */
export function nodeScreenRects(
  canvas: MeasuredCanvas,
  nodeId: string,
): ScreenRect[] {
  return createNodeRectCache(canvas)
    .of(nodeId)
    .map(({ rect }) => ({
      left: rect.x,
      top: rect.y,
      width: rect.width,
      height: rect.height,
    }))
}
