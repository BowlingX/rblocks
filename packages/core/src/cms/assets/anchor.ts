import { z } from 'zod'

const ANCHOR_POINTS = {
  nw: { x: 0, y: 0 },
  n: { x: 0.5, y: 0 },
  ne: { x: 1, y: 0 },
  e: { x: 1, y: 0.5 },
  se: { x: 1, y: 1 },
  s: { x: 0.5, y: 1 },
  sw: { x: 0, y: 1 },
  w: { x: 0, y: 0.5 },
} as const

/** A compass point on the edge of an image. */
export type Anchor = keyof typeof ANCHOR_POINTS

export const ANCHORS = Object.keys(ANCHOR_POINTS) as Anchor[]

export const anchorSchema = z.enum(ANCHORS)

export function anchorPoint(anchor: Anchor): { x: number; y: number } {
  return ANCHOR_POINTS[anchor]
}

/** The value when it is an anchor, else null. */
export function toAnchor(value: unknown) {
  return (ANCHORS as readonly unknown[]).includes(value)
    ? (value as Anchor)
    : null
}
