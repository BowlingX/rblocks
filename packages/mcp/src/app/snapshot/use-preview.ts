'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import type { MessageDescriptor } from 'react-intl'

import type {
  RenderOrigin,
  RenderTarget,
  SnapshotResult,
} from '#tools/render/target.js'

import { RefreshRenderSchema } from '#tools/render/target.js'

import type { HostBridge } from '../bridge/host-bridge.js'

import { messages } from '../app.lang.js'
import { callToolSafely } from '../bridge/host-bridge.js'
import { seedSnapshot, snapshotPromise } from './snapshot-cache.js'

const REFRESH_TIMEOUT_MS = 30_000

type Problem = MessageDescriptor | string

export type PreviewContent = SnapshotResult

export interface PreviewState {
  target: RenderTarget
  /** Null only until the first snapshot lands; a refresh keeps the last one, so the frame stays mounted. */
  content: PreviewContent | null
  loading: boolean
  error: Problem | null
  retry: () => void
  onRenderError: () => void
  /** Null for component previews, whose snapshot is rebuilt from the args it carries. */
  refresh: (() => void) | null
}

async function readRefresh(bridge: HostBridge, origin: RenderOrigin) {
  const result = await callToolSafely(
    bridge,
    'refresh_render_target',
    { origin },
    REFRESH_TIMEOUT_MS,
  )
  const parsed = RefreshRenderSchema.safeParse(result.structuredContent)
  return parsed.success ? parsed.data.render : null
}

function useSnapshot(
  bridge: HostBridge | null,
  target: RenderTarget,
  attempt: number,
) {
  const [content, setContent] = useState<PreviewContent | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const [reading, setReading] = useState(true)

  useEffect(() => {
    if (!bridge) return
    let cancelled = false
    setReading(true)
    const read = async () => {
      const state = await snapshotPromise(bridge, target, attempt)
      if (cancelled) return
      setReading(false)
      setError(state.status === 'error' ? state.message : null)
      if (state.status === 'ready') {
        setContent({ document: state.document, deleted: state.deleted })
      }
    }
    void read()
    return () => {
      cancelled = true
    }
  }, [bridge, target, attempt])

  return { content, error, reading, setError }
}

function useRefreshableTarget(
  bridge: HostBridge | null,
  initial: RenderTarget,
  reread: () => void,
) {
  const [target, setTarget] = useState(initial)
  const [refreshing, setRefreshing] = useState(false)
  const origin = target.kind === 'component' ? null : target.origin

  const refresh = useMemo(() => {
    if (!bridge || !origin) return null
    const apply = async () => {
      setRefreshing(true)
      try {
        const render = await readRefresh(bridge, origin)
        if (!render) return reread()
        seedSnapshot(render.target, { status: 'ready', ...render })
        setTarget(render.target)
      } finally {
        setRefreshing(false)
      }
    }
    return () => void apply()
  }, [bridge, origin, reread])

  return { target, refreshing, refresh }
}

/** Owns what the chrome needs, so the toolbar outlives every reload of the body. */
export function usePreview(
  bridge: HostBridge | null,
  initial: RenderTarget,
): PreviewState {
  const [attempt, setAttempt] = useState(0)
  const [renderFailed, setRenderFailed] = useState(false)
  const reread = useCallback(() => setAttempt((count) => count + 1), [])
  const { target, refreshing, refresh } = useRefreshableTarget(
    bridge,
    initial,
    reread,
  )
  const { content, error, reading, setError } = useSnapshot(
    bridge,
    target,
    attempt,
  )

  const onRenderError = useCallback(() => setRenderFailed(true), [])
  const retry = useCallback(() => {
    setRenderFailed(false)
    setError(null)
    reread()
  }, [setError, reread])

  return {
    target,
    content,
    loading: refreshing || reading,
    error: error ?? (renderFailed ? messages.renderFailed : null),
    retry,
    onRenderError,
    refresh,
  }
}
