'use client'

import { useCallback, useMemo } from 'react'

import { Navigate, useLocation } from 'react-router'

import type { RenderTarget } from '#tools/render/target.js'

import { useHostLink, useHostSignals } from '../bridge/host-provider.js'
import { renderTargetOf } from '../bridge/tool-result-target.js'
import { usePreview } from '../snapshot/use-preview.js'
import { FullscreenView } from './fullscreen-view.js'
import { InlineCanvasView } from './inline-canvas-view.js'

/** Keyed by the navigation, so a new tool result never inherits the previous target's state. */
function useRouteTarget() {
  const { state, key } = useLocation()
  return { target: useMemo(() => renderTargetOf(state), [state]), key }
}

function LoadedTarget({ target }: { target: RenderTarget }) {
  const { bridge, requestDisplayMode } = useHostLink()
  const { hostContext } = useHostSignals()
  const preview = usePreview(bridge, target)
  const exitFullscreen = useCallback(
    () => void requestDisplayMode('inline'),
    [requestDisplayMode],
  )
  return hostContext.displayMode === 'fullscreen' ? (
    <FullscreenView preview={preview} onExit={exitFullscreen} />
  ) : (
    <InlineCanvasView preview={preview} capture={target.capture} />
  )
}

export function TargetRoute() {
  const { target, key } = useRouteTarget()
  return target ? (
    <LoadedTarget key={key} target={target} />
  ) : (
    <Navigate to="/" replace />
  )
}
