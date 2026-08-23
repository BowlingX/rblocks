'use client'

import { useCallback } from 'react'

import { useLocation, useNavigate } from 'react-router'

import type { ViewportPresetId } from '#ui/viewport-presets'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'

import { buildPreviewPath } from './preview-path.js'

export interface OpenPreviewOptions {
  viewport?: ViewportPresetId
}

export function useOpenPreview() {
  const target = useWorkspaceTarget()
  const location = useLocation()
  const navigate = useNavigate()

  const openPreview = useCallback(
    (options?: OpenPreviewOptions) => {
      navigate(
        buildPreviewPath(location.pathname, location.search, options?.viewport),
      )
    },
    [navigate, location.pathname, location.search],
  )

  return target ? openPreview : null
}
