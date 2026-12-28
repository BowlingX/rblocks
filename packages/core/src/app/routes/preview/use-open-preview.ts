'use client'

import { useCallback } from 'react'

import { useLocation, useNavigate } from 'react-router'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'

import { buildPreviewPath } from './preview-path.js'

export interface OpenPreviewOptions {
  /** The width the preview starts at; the desktop one by default. */
  width?: number
}

export function useOpenPreview() {
  const target = useWorkspaceTarget()
  const location = useLocation()
  const navigate = useNavigate()

  const openPreview = useCallback(
    (options?: OpenPreviewOptions) => {
      navigate(
        buildPreviewPath(location.pathname, location.search, options?.width),
      )
    },
    [navigate, location.pathname, location.search],
  )

  return target ? openPreview : null
}
