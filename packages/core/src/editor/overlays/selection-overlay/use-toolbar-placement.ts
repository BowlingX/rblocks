'use client'

import type { CSSProperties } from 'react'

import type { NodeOverlayAction } from '../../canvas-controls/types.js'
import type { OverlayRect } from '../../store.js'

import { getChromeInsets } from '../../canvas/chrome-insets.js'
import {
  countToolbarItems,
  getToolbarRightShift,
  shouldAnchorToolbarLeft,
  shouldFlipToolbarInside,
} from './knob-geometry.js'

const INSETS_TTL_MS = 100

let insetsCache: { at: number; insets: ReturnType<typeof getChromeInsets> } = {
  at: -Infinity,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
}

function getCachedChromeInsets() {
  const now = performance.now()
  if (now - insetsCache.at > INSETS_TTL_MS) {
    insetsCache = { at: now, insets: getChromeInsets() }
  }
  return insetsCache.insets
}

export interface ToolbarPlacement {
  flipInside: boolean
  anchorLeft: boolean
  style: CSSProperties | undefined
}

export function useToolbarPlacement(
  rect: OverlayRect,
  actions: NodeOverlayAction[],
  hasParentButton: boolean,
): ToolbarPlacement {
  const insets = getCachedChromeInsets()
  const anchorLeft = shouldAnchorToolbarLeft(
    rect,
    countToolbarItems(actions, hasParentButton),
  )
  const rightShift = anchorLeft
    ? 0
    : getToolbarRightShift(rect, window.innerWidth, insets.right ?? 0)
  return {
    flipInside: shouldFlipToolbarInside(rect, insets.top ?? 0),
    anchorLeft,
    style: rightShift > 0 ? { right: rightShift } : undefined,
  }
}
