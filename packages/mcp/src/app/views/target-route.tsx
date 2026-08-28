'use client'

import { Suspense, use, useCallback, useMemo, useState } from 'react'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { Navigate, useLocation } from 'react-router'

import type { RenderTarget } from '#tools/render/target.js'

import type { SnapshotState } from '../snapshot/snapshot-state.js'

import { messages } from '../app.lang.js'
import { useHostLink, useHostSignals } from '../bridge/host-provider.js'
import { renderTargetOf } from '../bridge/tool-result-target.js'
import { snapshotPromise } from '../snapshot/snapshot-cache.js'
import { FullscreenView } from './fullscreen-view.js'
import { InlineCanvasView } from './inline-canvas-view.js'
import { Empty, Failed, Loading } from './states.js'

/** Keyed by the navigation, so a new tool result never inherits the previous target's state. */
function useRouteTarget() {
  const { state, key } = useLocation()
  return { target: useMemo(() => renderTargetOf(state), [state]), key }
}

function RenderedTarget({
  target,
  document,
}: {
  target: RenderTarget
  document: StaticDocument
}) {
  const { hostContext } = useHostSignals()
  const { requestDisplayMode } = useHostLink()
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
  onRetry,
}: {
  target: RenderTarget
  snapshot: Promise<SnapshotState>
  onRetry: () => void
}) {
  const state = use(snapshot)
  if (state.status === 'error') {
    return <Failed message={state.message} onRetry={onRetry} />
  }
  return <RenderedTarget target={target} document={state.document} />
}

function LoadedTarget({ target }: { target: RenderTarget }) {
  const { bridge } = useHostLink()
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((count) => count + 1), [])
  if (!bridge) return <Loading />
  return (
    <Suspense fallback={<Loading />}>
      <SnapshotView
        target={target}
        snapshot={snapshotPromise(bridge, target, attempt)}
        onRetry={retry}
      />
    </Suspense>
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
