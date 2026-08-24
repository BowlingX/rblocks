'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useLocation, useNavigate, useSearchParams } from 'react-router'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'
import {
  type PreviewSource,
  type PreviewStoreApi,
  createPreviewStore,
} from '#ui/preview'
import { presetForWidth } from '#ui/viewport-presets'

import {
  buildExitPath,
  isPreviewPath,
  parseAtParam,
  parseSourceParam,
  parseViewportParam,
} from './preview-path.js'

export function useIsPreviewRoute() {
  const location = useLocation()
  const target = useWorkspaceTarget()
  return target != null && isPreviewPath(location.pathname)
}

function setSearchParam(
  params: URLSearchParams,
  key: string,
  value: string | null,
) {
  const next = new URLSearchParams(params)
  if (value == null) next.delete(key)
  else next.set(key, value)
  return next
}

function viewportParamForWidth(width: number) {
  return presetForWidth(width)?.id ?? null
}

export function usePreviewUrlSyncedStore(): PreviewStoreApi {
  const [params, setParams] = useSearchParams()
  const active = useIsPreviewRoute()
  const viewportParam = parseViewportParam(params.get('viewport'))
  const [store] = useState(() =>
    createPreviewStore({ initialDevice: viewportParam ?? 'desktop' }),
  )

  const wasActiveRef = useRef(false)
  useEffect(() => {
    if (active === wasActiveRef.current) return
    wasActiveRef.current = active
    if (active) store.getState().resetViewport(viewportParam ?? 'desktop')
  }, [active, viewportParam, store])

  // Mirrors the param so resize drags skip the router entirely while the
  // written value would not change (custom widths map to an absent param).
  const viewportParamRef = useRef(viewportParam)
  useEffect(() => {
    viewportParamRef.current = viewportParam
  })

  useEffect(() => {
    if (!active) return
    return store.subscribe((state, previous) => {
      if (state.width === previous.width) return
      const presetId = viewportParamForWidth(state.width)
      if (viewportParamRef.current === presetId) return
      viewportParamRef.current = presetId
      setParams((current) => setSearchParam(current, 'viewport', presetId), {
        replace: true,
      })
    })
  }, [active, store, setParams])

  useEffect(() => {
    if (!active || !viewportParam) return
    const state = store.getState()
    if (viewportParamForWidth(state.width) !== viewportParam) {
      state.selectDevice(viewportParam)
    }
  }, [active, viewportParam, store])

  return store
}

export function useSearchParamValue(
  key: string,
  parse?: (raw: string | null) => string | null,
) {
  const [params, setParams] = useSearchParams()
  const value = parse ? parse(params.get(key)) : params.get(key)

  const setValue = useCallback(
    (next: string | null) => {
      setParams((current) => setSearchParam(current, key, next))
    },
    [key, setParams],
  )

  return { value, setValue }
}

export function useSimulatedDate() {
  return useSearchParamValue('at', parseAtParam)
}

export function useSymbolVariantParam() {
  return useSearchParamValue('sv')
}

export function usePreviewSource() {
  const { value, setValue } = useSearchParamValue('source', parseSourceParam)
  const source: PreviewSource = value === 'live' ? 'live' : 'draft'
  const setSource = useCallback(
    (next: PreviewSource) => {
      setValue(next === 'live' ? 'live' : null)
    },
    [setValue],
  )
  return { source, setSource }
}

export function usePreviewExit() {
  const location = useLocation()
  const navigate = useNavigate()
  return useCallback(() => {
    navigate(buildExitPath(location.pathname, location.search))
  }, [navigate, location.pathname, location.search])
}
