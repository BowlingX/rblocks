'use client'

import type { CSSProperties } from 'react'

import type { NodeOverlayAction } from '#editor/canvas-controls/types.js'
import type { OverlayRect } from '#editor/store.js'

import { getCachedChromeInsetsFor } from '#editor/canvas/chrome-insets.js'
import { useEditorStoreApi } from '#editor/editor-store-context.jsx'

import {
  countToolbarItems,
  getToolbarRightShift,
  getToolbarVertical,
  shouldAnchorToolbarLeft,
} from './knob-geometry.js'

function placementStyle(rightShift: number, pin: number) {
  if (rightShift <= 0 && pin <= 0) return
  const style: CSSProperties & Record<'--toolbar-pin', string> = {
    '--toolbar-pin': `${pin}px`,
  }
  if (rightShift > 0) style.right = rightShift
  return style
}

export function useToolbarPlacement(
  rect: OverlayRect,
  actions: NodeOverlayAction[],
  extraButtons: number,
) {
  const store = useEditorStoreApi()
  const insets = getCachedChromeInsetsFor(store.getState().canvasElement)
  const anchorLeft = shouldAnchorToolbarLeft(
    rect,
    countToolbarItems(actions, extraButtons),
  )
  const rightShift = anchorLeft
    ? 0
    : getToolbarRightShift(rect, window.innerWidth, insets.right)
  const vertical = getToolbarVertical(rect, {
    top: insets.top,
    bottom: window.innerHeight - insets.bottom,
  })
  return {
    side: vertical.side,
    anchorLeft,
    style: placementStyle(rightShift, vertical.pin),
  }
}
