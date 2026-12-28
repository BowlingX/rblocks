import { attributeSelector } from '#utils/attribute-selector'

import type { FrameSurface } from '../frame-surface.js'

import {
  getCanvasPointTransform,
  getElementAtPoint,
  getIframeElementScreenRect,
  getNearestIframeEntry,
} from '../utils.js'

/** Where a pointer is on a page every client shows in canvas frames of its own. */
export interface PointerAnchor {
  /** The width of the frame the pointer is over or nearest to. */
  frame: number
  /** The node under the pointer; null over none, where the frame places it. */
  node: string | null
  /** The share of the node's width, or pixels from the frame's left edge without a node. */
  x: number
  /** The share of the node's height, or pixels from the frame's top edge without a node. */
  y: number
}

interface CanvasPoint {
  x: number
  y: number
}

const roundedShare = (value: number) => Math.round(value * 100_000) / 100_000
const roundedPixels = (value: number) => Math.round(value * 10) / 10

const hasArea = ({ width, height }: { width: number; height: number }) =>
  width > 0 && height > 0

function anchorToFrame(
  surface: FrameSurface,
  clientX: number,
  clientY: number,
): PointerAnchor | null {
  const nearest = getNearestIframeEntry(surface.iframes, clientX, clientY)
  if (!nearest) return null
  const { toLocal } = getCanvasPointTransform(surface)
  const rect = nearest.iframe.getBoundingClientRect()
  const corner = toLocal(rect.left, rect.top)
  const point = toLocal(clientX, clientY)
  return {
    frame: nearest.iframe.clientWidth,
    node: null,
    x: roundedPixels(point.x - corner.x),
    y: roundedPixels(point.y - corner.y),
  }
}

/** Anchors a point in the canvas's content pixels to the nearest frame; null without frames. */
export function anchorCanvasPoint(surface: FrameSurface, point: CanvasPoint) {
  const { x, y } = getCanvasPointTransform(surface).toClient(point.x, point.y)
  return anchorToFrame(surface, x, y)
}

/** Anchors a point in the page's client coordinates to the node of `docId` under it, else to the nearest frame; null without frames. */
export function anchorPointer(
  surface: FrameSurface,
  clientX: number,
  clientY: number,
  docId?: string,
): PointerAnchor | null {
  const found = getElementAtPoint(surface, clientX, clientY, docId)
  if (!found || !hasArea(found.rect)) {
    return anchorToFrame(surface, clientX, clientY)
  }
  const { nodeId, rect, hit } = found
  return {
    frame: hit.iframe.clientWidth,
    node: nodeId,
    x: roundedShare((clientX - rect.left) / rect.width),
    y: roundedShare((clientY - rect.top) / rect.height),
  }
}

function closestFrame({ iframes }: FrameSurface, width: number) {
  let closest: HTMLIFrameElement | null = null
  let least = Infinity
  for (const { iframeRef } of iframes.values()) {
    const iframe = iframeRef.current
    if (!iframe) continue
    const difference = Math.abs(iframe.clientWidth - width)
    if (difference < least) {
      closest = iframe
      least = difference
    }
  }
  return closest
}

/** The anchor's point on this canvas, in its content pixels, through the frame closest in width; null while that frame does not show the node. */
export function placePointer(
  surface: FrameSurface,
  { frame, node, x, y }: PointerAnchor,
): CanvasPoint | null {
  const iframe = closestFrame(surface, frame)
  if (!iframe) return null
  const { toLocal } = getCanvasPointTransform(surface)
  if (node === null) {
    const rect = iframe.getBoundingClientRect()
    const corner = toLocal(rect.left, rect.top)
    return { x: corner.x + x, y: corner.y + y }
  }
  const shown = getIframeElementScreenRect(
    surface,
    iframe,
    attributeSelector('data-node-id', node),
  )
  if (!shown || !hasArea(shown.rect)) return null
  const { left, top, width, height } = shown.rect
  return toLocal(left + x * width, top + y * height)
}
