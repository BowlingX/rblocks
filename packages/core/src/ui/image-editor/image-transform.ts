import { clamp } from '#ui/canvas/geometry.js'
import { roundFraction } from '#utils/fraction.js'

export interface NormPoint {
  x: number
  y: number
}

export interface NormRect {
  x: number
  y: number
  width: number
  height: number
}

export interface PixelSize {
  width: number
  height: number
}

/** Clockwise rotation in degrees. */
export type Rotation = 0 | 90 | 180 | 270

export type FocalMode = 'smart' | 'manual'

/**
 * Normalized image transform. Applied in this order: mirror the source
 * (`flipH`/`flipV`), then rotate clockwise by `rotate`.
 */
export interface ImageTransform {
  /** Crop rectangle as 0..1 fractions of the source, before mirroring and rotation. */
  crop: NormRect
  /** Focal point as 0..1 fractions of the source, before mirroring and rotation. */
  focalPoint: NormPoint
  /** `smart` lets delivery choose the region and ignores `focalPoint`. */
  focalMode: FocalMode
  rotate: Rotation
  /** Mirrors the source horizontally, before the rotation. */
  flipH: boolean
  /** Mirrors the source vertically, before the rotation. */
  flipV: boolean
}

export interface Orientation {
  rotate: Rotation
  flipH: boolean
  flipV: boolean
}

/** Orientation as the CSS applies it: rotate first, then mirror in display space. */
export interface VisualOrientation {
  turns: number
  mirrorX: boolean
  mirrorY: boolean
}

export type Anchor = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export const FULL_RECT: NormRect = { x: 0, y: 0, width: 1, height: 1 }

export const CENTER_POINT: NormPoint = { x: 0.5, y: 0.5 }

export const DEFAULT_IMAGE_TRANSFORM: ImageTransform = {
  crop: FULL_RECT,
  focalPoint: CENTER_POINT,
  focalMode: 'manual',
  rotate: 0,
  flipH: false,
  flipV: false,
}

export function normalizePoint(point: NormPoint) {
  return { x: roundFraction(point.x), y: roundFraction(point.y) }
}

export function normalizeRect(rect: NormRect) {
  const width = roundFraction(rect.width)
  const height = roundFraction(rect.height)
  return {
    x: roundFraction(Math.min(rect.x, 1 - width)),
    y: roundFraction(Math.min(rect.y, 1 - height)),
    width,
    height,
  }
}

export function normalizeTransform(value: ImageTransform) {
  return {
    ...value,
    crop: normalizeRect(value.crop),
    focalPoint: normalizePoint(value.focalPoint),
  }
}

export function isQuarterTurn(rotate: Rotation) {
  return rotate === 90 || rotate === 270
}

export function displaySize(intrinsic: PixelSize, rotate: Rotation) {
  return isQuarterTurn(rotate)
    ? { width: intrinsic.height, height: intrinsic.width }
    : { width: intrinsic.width, height: intrinsic.height }
}

export function pointSourceToDisplay(
  point: NormPoint,
  orientation: Orientation,
) {
  const x = orientation.flipH ? 1 - point.x : point.x
  const y = orientation.flipV ? 1 - point.y : point.y
  switch (orientation.rotate) {
    case 90:
      return { x: 1 - y, y: x }
    case 180:
      return { x: 1 - x, y: 1 - y }
    case 270:
      return { x: y, y: 1 - x }
    default:
      return { x, y }
  }
}

export function pointDisplayToSource(
  point: NormPoint,
  orientation: Orientation,
) {
  const { x, y } = point
  const turned =
    orientation.rotate === 90
      ? { x: y, y: 1 - x }
      : orientation.rotate === 180
        ? { x: 1 - x, y: 1 - y }
        : orientation.rotate === 270
          ? { x: 1 - y, y: x }
          : { x, y }
  return {
    x: orientation.flipH ? 1 - turned.x : turned.x,
    y: orientation.flipV ? 1 - turned.y : turned.y,
  }
}

function mapRect(rect: NormRect, map: (point: NormPoint) => NormPoint) {
  const start = map({ x: rect.x, y: rect.y })
  const end = map({ x: rect.x + rect.width, y: rect.y + rect.height })
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
}

export function rectSourceToDisplay(rect: NormRect, orientation: Orientation) {
  return mapRect(rect, (point) => pointSourceToDisplay(point, orientation))
}

export function rectDisplayToSource(rect: NormRect, orientation: Orientation) {
  return mapRect(rect, (point) => pointDisplayToSource(point, orientation))
}

const ANCHOR_POINTS: Record<Anchor, NormPoint> = {
  nw: { x: 0, y: 0 },
  n: { x: 0.5, y: 0 },
  ne: { x: 1, y: 0 },
  e: { x: 1, y: 0.5 },
  se: { x: 1, y: 1 },
  s: { x: 0.5, y: 1 },
  sw: { x: 0, y: 1 },
  w: { x: 0, y: 0.5 },
}

export const ANCHORS = Object.keys(ANCHOR_POINTS) as Anchor[]

export function anchorPoint(anchor: Anchor) {
  return ANCHOR_POINTS[anchor]
}

// Inputs are only 0, 0.5 and 1, and the maps use `1 - v` and swaps, so exact
// comparison is safe here.
function anchorAt(point: NormPoint) {
  return ANCHORS.find(
    (key) =>
      ANCHOR_POINTS[key].x === point.x && ANCHOR_POINTS[key].y === point.y,
  )!
}

export function anchorSourceToDisplay(
  anchor: Anchor,
  orientation: Orientation,
) {
  return anchorAt(pointSourceToDisplay(ANCHOR_POINTS[anchor], orientation))
}

export function anchorDisplayToSource(
  anchor: Anchor,
  orientation: Orientation,
) {
  return anchorAt(pointDisplayToSource(ANCHOR_POINTS[anchor], orientation))
}

/** Which crop control a keyboard range drives. */
export type CropControl = 'x' | 'y' | 'width' | 'height'

// Position controls slide the whole box, so both edges of their axis move.
const CONTROL_ANCHORS: Record<CropControl, Anchor[]> = {
  x: ['w', 'e'],
  y: ['n', 's'],
  width: ['e'],
  height: ['s'],
}

const NO_ANCHORS: Anchor[] = []

/** The display-space handles a focused control moves, for the focus indicator. */
export function anchorsForControl(control: string | null) {
  return control && control in CONTROL_ANCHORS
    ? CONTROL_ANCHORS[control as CropControl]
    : NO_ANCHORS
}

export function oppositeAnchor(anchor: Anchor) {
  const point = ANCHOR_POINTS[anchor]
  return anchorAt({ x: 1 - point.x, y: 1 - point.y })
}

export function nextTurns(turns: number, target: Rotation) {
  const current = ((turns % 4) + 4) % 4
  let delta = target / 90 - current
  if (delta > 2) delta -= 4
  if (delta <= -2) delta += 4
  return turns + delta
}

export function canonicalOrientation(visual: VisualOrientation) {
  const rotate = ((((visual.turns % 4) + 4) % 4) * 90) as Rotation
  const mirrored = visual.mirrorX !== visual.mirrorY
  return {
    rotate: mirrored ? (((360 - rotate) % 360) as Rotation) : rotate,
    flipH: visual.mirrorX,
    flipV: visual.mirrorY,
  }
}

/** The same orientation the way an image proxy applies it: rotate, then mirror. */
export function displayOrientation(orientation: Orientation) {
  const mirrored = orientation.flipH !== orientation.flipV
  return {
    rotate: (mirrored
      ? (360 - orientation.rotate) % 360
      : orientation.rotate) as Rotation,
    flipH: orientation.flipH,
    flipV: orientation.flipV,
  }
}

export function visualOrientation(
  orientation: Orientation,
  previousTurns: number,
) {
  const display = displayOrientation(orientation)
  return {
    turns: nextTurns(previousTurns, display.rotate),
    mirrorX: display.flipH,
    mirrorY: display.flipV,
  }
}

export function rotateTransform(value: ImageTransform, direction: 1 | -1) {
  const visual = visualOrientation(value, 0)
  return {
    ...value,
    ...canonicalOrientation({ ...visual, turns: visual.turns + direction }),
  }
}

export function flipTransform(value: ImageTransform, axis: 'x' | 'y') {
  const visual = visualOrientation(value, 0)
  return {
    ...value,
    ...canonicalOrientation({
      ...visual,
      mirrorX: axis === 'x' ? !visual.mirrorX : visual.mirrorX,
      mirrorY: axis === 'y' ? !visual.mirrorY : visual.mirrorY,
    }),
  }
}

export function clampPointToRect(point: NormPoint, rect: NormRect) {
  return {
    x: clamp(point.x, rect.x, rect.x + rect.width),
    y: clamp(point.y, rect.y, rect.y + rect.height),
  }
}

/** Applies a source-space crop and keeps the focal point inside it. */
export function withDisplayCrop(
  value: ImageTransform,
  crop: NormRect,
): ImageTransform {
  return {
    ...value,
    crop,
    focalPoint: normalizePoint(clampPointToRect(value.focalPoint, crop)),
  }
}

/** Focal point as fractions of the crop; the centre for an empty crop. */
export function focalPointInCrop(point: NormPoint, crop: NormRect) {
  if (crop.width <= 0 || crop.height <= 0) return CENTER_POINT
  const inside = clampPointToRect(point, crop)
  return {
    x: (inside.x - crop.x) / crop.width,
    y: (inside.y - crop.y) / crop.height,
  }
}

/**
 * Focal point as fractions of the cropped, rotated output. This is the quantity
 * an image proxy's focal-point gravity expects.
 */
export function focalPointInOutput(value: ImageTransform) {
  return normalizePoint(
    pointSourceToDisplay(focalPointInCrop(value.focalPoint, value.crop), value),
  )
}

/** The crop rectangle in source pixels — the single rounding rule for it. */
export function outputRect(value: ImageTransform, intrinsic: PixelSize) {
  return {
    x: Math.round(value.crop.x * intrinsic.width),
    y: Math.round(value.crop.y * intrinsic.height),
    width: Math.max(1, Math.round(value.crop.width * intrinsic.width)),
    height: Math.max(1, Math.round(value.crop.height * intrinsic.height)),
  }
}

/** Pixel size of the cropped, rotated result. */
export function outputSize(value: ImageTransform, intrinsic: PixelSize) {
  const { width, height } = outputRect(value, intrinsic)
  return displaySize({ width, height }, value.rotate)
}
