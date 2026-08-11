'use client'

import type { CSSProperties } from 'react'

import type { NodeOverlayAction } from '../../canvas-controls/types.js'
import type { OverlayRect } from '../../store.js'

import { getCachedChromeInsetsFor } from '../../canvas/chrome-insets.js'
import { useEditorStoreApi } from '../../editor-store-context.js'
import {
  countToolbarItems,
  getToolbarRightShift,
  shouldAnchorToolbarLeft,
  shouldFlipToolbarInside,
} from './knob-geometry.js'

export interface ToolbarPlacement {
  flipInside: boolean
  anchorLeft: boolean
  style: CSSProperties | undefined
}

export function useToolbarPlacement(
  rect: OverlayRect,
  actions: NodeOverlayAction[],
  hasParentButton: boolean,
) {
  const store = useEditorStoreApi()
  const insets = getCachedChromeInsetsFor(store.getState().canvasElement)
  const anchorLeft = shouldAnchorToolbarLeft(
    rect,
    countToolbarItems(actions, hasParentButton),
  )
  const rightShift = anchorLeft
    ? 0
    : getToolbarRightShift(rect, window.innerWidth, insets.right)
  return {
    flipInside: shouldFlipToolbarInside(rect, insets.top),
    anchorLeft,
    style: rightShift > 0 ? { right: rightShift } : undefined,
  }
}
