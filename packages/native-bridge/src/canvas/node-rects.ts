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
  rects: Map<string, Rect | null>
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

function localRect(
  canvas: MeasuredCanvas,
  frameId: string,
  nodeId: string,
): Rect | null {
  const element = iframeOf(canvas, frameId)?.contentDocument?.querySelector(
    attributeSelector('data-node-id', nodeId),
  )
  if (!element) return null
  const { left, top, width, height } = getElementRect(element)
  return { x: left, y: top, width, height }
}

function projected(
  local: Rect,
  offset: Point,
  origin: Point,
  { x, y, scale }: Transform,
): Rect {
  return {
    x: rounded((origin.x + offset.x + local.x) * scale + x),
    y: rounded((origin.y + offset.y + local.y) * scale + y),
    width: rounded(local.width * scale),
    height: rounded(local.height * scale),
  }
}

/**
 * The rects of nodes in every frame that renders them, in web view
 * coordinates: read inside a frame once, then projected through the camera
 * until `forget` drops what was read in a frame, or in all without one.
 */
export function createNodeRectCache(canvas: MeasuredCanvas) {
  const measures = new Map<string, FrameMeasure>()
  const measureOf = (frameId: string) => {
    const measure = getOrCreate(measures, frameId, () => ({
      offset: null,
      rects: new Map(),
    }))
    measure.offset ??= frameOffset(canvas, frameId)
    return measure
  }
  const localOf = ({ rects }: FrameMeasure, frameId: string, nodeId: string) =>
    getOrCreate(rects, nodeId, () => localRect(canvas, frameId, nodeId))
  return {
    of(nodeId: string): FrameRect[] {
      const { transform, origins } = canvas.store.getState()
      return canvas.frames.flatMap(({ id }) => {
        const measure = measureOf(id)
        const local = localOf(measure, id, nodeId)
        const origin = origins[id]
        if (!measure.offset || !local || !origin) return []
        return [
          {
            frameId: id,
            rect: projected(local, measure.offset, origin, transform),
          },
        ]
      })
    },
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
