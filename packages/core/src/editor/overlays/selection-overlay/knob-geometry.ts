import type { CSSProperties } from 'react'

import type { KnobPlacement, KnobSide } from '#schema'

import { clamp } from '#ui/canvas'

import type { NodeOverlayAction } from '../../canvas-controls/types.js'
import type { OverlayRect } from '../../store.js'

export interface Point {
  x: number
  y: number
}

export const MAX_INLINE_ACTIONS = 2
export const MIN_KNOB_RECT_SIZE = 48
const TOOLBAR_HEIGHT_ESTIMATE = 36
const TOOLBAR_ITEM_ESTIMATE = 32

export function partitionActions(actions: NodeOverlayAction[]) {
  if (actions.length <= MAX_INLINE_ACTIONS) {
    return { visible: actions, overflow: [] as NodeOverlayAction[] }
  }
  return {
    visible: actions.slice(0, MAX_INLINE_ACTIONS),
    overflow: actions.slice(MAX_INLINE_ACTIONS),
  }
}

export function countToolbarItems(
  actions: NodeOverlayAction[],
  hasParentButton: boolean,
) {
  return (
    Math.min(actions.length, MAX_INLINE_ACTIONS) +
    (actions.length > MAX_INLINE_ACTIONS ? 1 : 0) +
    (hasParentButton ? 1 : 0) +
    1
  )
}

export function shouldFlipToolbarInside(rect: OverlayRect, topInset: number) {
  return rect.top - TOOLBAR_HEIGHT_ESTIMATE < topInset
}

export function shouldAnchorToolbarLeft(rect: OverlayRect, itemCount: number) {
  return rect.left + rect.width < itemCount * TOOLBAR_ITEM_ESTIMATE
}

export function getToolbarRightShift(
  rect: OverlayRect,
  viewportWidth: number,
  rightInset: number,
) {
  const overflow = rect.left + rect.width - (viewportWidth - rightInset)
  return clamp(overflow, 0, Math.max(0, rect.width - 48))
}

export function shouldShowKnobs(rect: OverlayRect) {
  return rect.width >= MIN_KNOB_RECT_SIZE && rect.height >= MIN_KNOB_RECT_SIZE
}

export function isVerticalSide(side: KnobSide) {
  return side === 'top' || side === 'bottom'
}

export function knobValueFromPointer(args: {
  side: KnobSide
  placement: KnobPlacement
  startValue: number
  startClient: Point
  client: Point
  scale: number
  min?: number
  max?: number
  step?: number
}) {
  const axisDelta = isVerticalSide(args.side)
    ? args.client.y - args.startClient.y
    : args.client.x - args.startClient.x
  const outwardSign = args.side === 'top' || args.side === 'left' ? -1 : 1
  const sign = args.placement === 'outside' ? outwardSign : -outwardSign
  const raw = args.startValue + (sign * axisDelta) / args.scale
  const stepped = args.step
    ? Math.round(raw / args.step) * args.step
    : Math.round(raw)
  return clamp(stepped, args.min ?? 0, args.max ?? Infinity)
}

export function stepKnobValue(
  value: number,
  direction: 1 | -1,
  args: { min?: number; max?: number; step?: number; multiplier?: number },
) {
  const next = value + direction * (args.step ?? 1) * (args.multiplier ?? 1)
  return clamp(next, args.min ?? 0, args.max ?? Infinity)
}

const OPPOSITE_SIDE: Record<KnobSide, KnobSide> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
}

/**
 * Region styles are edge-relative (insets and percentages, never measured
 * rect dimensions): the overlay rect lags a frame behind the document while
 * a drag resizes the node, so anchoring to the far edge via `rect.height`/
 * `rect.width` would make the region jump against the fresh drag value.
 */
export function getSpacingRegionStyle(
  side: KnobSide,
  placement: KnobPlacement,
  sizePx: number,
): CSSProperties {
  const anchor: CSSProperties =
    placement === 'inside' ? { [side]: 0 } : { [OPPOSITE_SIDE[side]]: '100%' }
  return isVerticalSide(side)
    ? { left: 0, width: '100%', height: sizePx, ...anchor }
    : { top: 0, height: '100%', width: sizePx, ...anchor }
}
