import type { Anchor } from '#cms/assets/anchor.js'

import { anchorPoint } from '#cms/assets/anchor.js'
import { clamp } from '#ui/canvas/geometry.js'

import type { NormPoint, NormRect, PixelSize } from './image-transform.js'

import { clampPointToRect } from './image-transform.js'

export const EDGE_SNAP_TARGETS = [0, 1 / 3, 0.5, 2 / 3, 1]

export function snapValue(
  value: number,
  targets: readonly number[],
  threshold: number,
) {
  if (threshold <= 0) return value
  let best = threshold
  let snapped = value
  for (const target of targets) {
    const distance = Math.abs(value - target)
    if (distance < best) {
      best = distance
      snapped = target
    }
  }
  return snapped
}

export function snapRectAxis(
  position: number,
  size: number,
  threshold: number,
) {
  if (threshold <= 0) return position
  let best = threshold
  let offset = 0
  for (const reference of [position, position + size / 2, position + size]) {
    for (const target of EDGE_SNAP_TARGETS) {
      const distance = Math.abs(reference - target)
      if (distance < best) {
        best = distance
        offset = target - reference
      }
    }
  }
  return position + offset
}

export function clampRectToBounds(rect: NormRect) {
  const width = Math.min(rect.width, 1)
  const height = Math.min(rect.height, 1)
  return {
    x: clamp(rect.x, 0, 1 - width),
    y: clamp(rect.y, 0, 1 - height),
    width,
    height,
  }
}

/** Converts a display pixel aspect into the width/height ratio of a normalized rect. */
export function normalizedRatio(ratio: number, display: PixelSize) {
  return (ratio * display.height) / display.width
}

export function fitRectToRatio(rect: NormRect, ratio: number) {
  const area = rect.width * rect.height
  let height = Math.sqrt(area / ratio)
  let width = height * ratio
  const scale = Math.min(1, 1 / width, 1 / height)
  width *= scale
  height *= scale
  return clampRectToBounds({
    x: rect.x + rect.width / 2 - width / 2,
    y: rect.y + rect.height / 2 - height / 2,
    width,
    height,
  })
}

function axisAnchor(
  start: number,
  size: number,
  sign: number,
  pointer: number,
  min: number,
) {
  if (sign === 0) {
    const center = start + size / 2
    return {
      extent: 0,
      max: 2 * Math.min(center, 1 - center),
      place: (next: number) => center - next / 2,
    }
  }
  const fixed = sign > 0 ? start : start + size
  const room = (toward: number) => (toward > 0 ? 1 - fixed : fixed)
  const crossed = Math.sign(pointer - fixed) || sign
  const side = room(crossed) >= min ? crossed : sign
  return {
    extent: (pointer - fixed) * side,
    max: room(side),
    place: (next: number) => (side > 0 ? fixed : fixed - next),
  }
}

function freeAxis(
  start: number,
  size: number,
  sign: number,
  pointer: number,
  min: number,
) {
  if (sign === 0) return { start, size }
  const axis = axisAnchor(start, size, sign, pointer, min)
  const next = clamp(axis.extent, Math.min(min, axis.max), axis.max)
  return { start: axis.place(next), size: next }
}

function freeResize(
  start: NormRect,
  signX: number,
  signY: number,
  pointer: NormPoint,
  min: NormPoint,
) {
  const x = freeAxis(start.x, start.width, signX, pointer.x, min.x)
  const y = freeAxis(start.y, start.height, signY, pointer.y, min.y)
  return { x: x.start, y: y.start, width: x.size, height: y.size }
}

function drivenWidth(
  signX: number,
  signY: number,
  offset: NormPoint,
  ratio: number,
) {
  if (signX !== 0 && signY !== 0) {
    const length = Math.hypot(ratio, 1)
    const projection = Math.max(0, (offset.x * ratio + offset.y) / length)
    return (projection / length) * ratio
  }
  if (signX === 0) return Math.max(0, offset.y) * ratio
  return Math.max(0, offset.x)
}

function ratioResize(
  start: NormRect,
  signX: number,
  signY: number,
  pointer: NormPoint,
  ratio: number,
  min: NormPoint,
) {
  const lower = Math.max(min.x, min.y * ratio)
  const axisX = axisAnchor(start.x, start.width, signX, pointer.x, lower)
  const axisY = axisAnchor(
    start.y,
    start.height,
    signY,
    pointer.y,
    lower / ratio,
  )
  const upper = Math.min(axisX.max, axisY.max * ratio)
  const width = clamp(
    drivenWidth(signX, signY, { x: axisX.extent, y: axisY.extent }, ratio),
    Math.min(lower, upper),
    upper,
  )
  const height = width / ratio

  return {
    x: axisX.place(width),
    y: axisY.place(height),
    width,
    height,
  }
}

export interface ResizeCropArgs {
  /** Crop rect in display space, as it was at drag start. */
  start: NormRect
  /** Which handle is being dragged, in display space. */
  anchor: Anchor
  /** Pointer position in display space, as a fraction of the frame. */
  pointer: NormPoint
  /** Normalized width/height ratio to keep, or null for a free drag. */
  ratio: number | null
  min: NormPoint
  snap: NormPoint | null
}

export function resizeCropRect({
  start,
  anchor,
  pointer,
  ratio,
  min,
  snap,
}: ResizeCropArgs) {
  const point = anchorPoint(anchor)
  const signX = Math.sign(point.x - 0.5)
  const signY = Math.sign(point.y - 0.5)
  const snapped = snap
    ? {
        x: snapValue(pointer.x, EDGE_SNAP_TARGETS, snap.x),
        y: snapValue(pointer.y, EDGE_SNAP_TARGETS, snap.y),
      }
    : pointer

  return ratio
    ? ratioResize(start, signX, signY, snapped, ratio, min)
    : freeResize(start, signX, signY, snapped, min)
}

export interface MoveCropArgs {
  start: NormRect
  delta: NormPoint
  snap: NormPoint | null
}

export function moveCropRect({ start, delta, snap }: MoveCropArgs) {
  const x = start.x + delta.x
  const y = start.y + delta.y
  return clampRectToBounds({
    x: snap ? snapRectAxis(x, start.width, snap.x) : x,
    y: snap ? snapRectAxis(y, start.height, snap.y) : y,
    width: start.width,
    height: start.height,
  })
}

function focalTargets(start: number, size: number) {
  return [start + size / 3, start + size / 2, start + (size * 2) / 3]
}

export interface MoveFocalPointArgs {
  point: NormPoint
  bounds: NormRect
  snap: NormPoint | null
}

export function moveFocalPoint({ point, bounds, snap }: MoveFocalPointArgs) {
  const snapped = snap
    ? {
        x: snapValue(point.x, focalTargets(bounds.x, bounds.width), snap.x),
        y: snapValue(point.y, focalTargets(bounds.y, bounds.height), snap.y),
      }
    : point
  return clampPointToRect(snapped, bounds)
}
