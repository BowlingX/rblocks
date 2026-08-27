'use client'

import { useCallback, useMemo, useState } from 'react'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { Navigate, useLocation } from 'react-router'

import type { RenderTarget } from '#tools/render/target.js'

import { messages } from '../app.lang.js'
import { useHost } from '../bridge/host-provider.js'
import { renderTargetOf } from '../bridge/tool-result-target.js'
import { useSnapshot } from '../snapshot/use-snapshot.js'
import { FullscreenView } from './fullscreen-view.js'
import { InlineCanvasView } from './inline-canvas-view.js'
import { Empty, Failed, Loading } from './states.js'

function useRouteTarget() {
  const { state } = useLocation()
  return useMemo(() => renderTargetOf(state), [state])
}

function RenderedTarget({
  target,
  document,
}: {
  target: RenderTarget
  document: StaticDocument
}) {
  const { hostContext, requestDisplayMode } = useHost()
  const [failed, setFailed] = useState(false)
  const exitFullscreen = useCallback(
    () => void requestDisplayMode('inline'),
    [requestDisplayMode],
  )
  const revealKey = useMemo(() => JSON.stringify(target.snapshot), [target])
  const retry = useCallback(() => setFailed(false), [])

  if (failed) return <Failed message={messages.renderFailed} onRetry={retry} />
  if (document.root.length === 0) return <Empty />
  return hostContext.displayMode === 'fullscreen' ? (
    <FullscreenView
      document={document}
      revealKey={revealKey}
      onExit={exitFullscreen}
      onErrorChange={setFailed}
    />
  ) : (
    <InlineCanvasView
      target={target}
      document={document}
      onErrorChange={setFailed}
    />
  )
}

function SnapshotView({
  target,
  snapshot,
}: {
  target: RenderTarget
  snapshot: ReturnType<typeof useSnapshot>
}) {
  if (snapshot.status === 'loading') return <Loading />
  if (snapshot.status === 'error') {
    return <Failed message={snapshot.message} onRetry={snapshot.retry} />
  }
  return <RenderedTarget target={target} document={snapshot.document} />
}

export function TargetRoute() {
  const target = useRouteTarget()
  const { bridge } = useHost()
  const snapshot = useSnapshot(bridge, target)
  return target ? (
    <SnapshotView target={target} snapshot={snapshot} />
  ) : (
    <Navigate to="/" replace />
  )
}
