'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useLocation, useNavigate, useSearchParams } from 'react-router'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'
import { type PreviewStoreApi, createPreviewStore } from '#ui/preview'
import { VIEWPORT_WIDTHS } from '#viewport'

import {
  buildExitPath,
  isPreviewPath,
  parseAtParam,
  parseViewportParam,
  presetOfWidth,
} from './preview-path.js'

export function useIsPreviewRoute() {
  const location = useLocation()
  const target = useWorkspaceTarget()
  return target != null && isPreviewPath(location.pathname)
}

export function setSearchParams(
  params: URLSearchParams,
  changes: Record<string, string | null>,
) {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(changes)) {
    if (value == null) next.delete(key)
    else next.set(key, value)
  }
  return next
}

export function usePreviewUrlSyncedStore(): PreviewStoreApi {
  const [params, setParams] = useSearchParams()
  const active = useIsPreviewRoute()
  const paramWidth = parseViewportParam(params.get('viewport'))
  const startWidth = paramWidth ?? VIEWPORT_WIDTHS.desktop
  const [store] = useState(() =>
    createPreviewStore({ initialWidth: startWidth }),
  )

  const wasActiveRef = useRef(false)
  useEffect(() => {
    if (active === wasActiveRef.current) return
    wasActiveRef.current = active
    if (active) store.getState().resetViewport(startWidth)
  }, [active, startWidth, store])

  // Mirrors the param so resize drags skip the router entirely while the
  // written value would not change (widths of no preset map to an absent param).
  const paramWidthRef = useRef(paramWidth)
  useEffect(() => {
    paramWidthRef.current = paramWidth
  })

  useEffect(() => {
    if (!active) return
    return store.subscribe((state, previous) => {
      if (state.width === previous.width) return
      const presetId = presetOfWidth(state.width)
      const nextWidth = presetId && state.width
      if (paramWidthRef.current === nextWidth) return
      paramWidthRef.current = nextWidth
      setParams((current) => setSearchParams(current, { viewport: presetId }), {
        replace: true,
      })
    })
  }, [active, store, setParams])

  useEffect(() => {
    if (!active || !paramWidth) return
    store.getState().setWidth(paramWidth)
  }, [active, paramWidth, store])

  return store
}

export function useSimulatedDate() {
  const [params] = useSearchParams()
  return parseAtParam(params.get('at'))
}

export function usePreviewExit() {
  const location = useLocation()
  const navigate = useNavigate()
  return useCallback(() => {
    navigate(buildExitPath(location.pathname, location.search))
  }, [navigate, location.pathname, location.search])
}
