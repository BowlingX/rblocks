'use client'

import { lazy } from 'react'

const loadTopbarControls = () =>
  import('#app/routes/preview/preview-topbar-controls.jsx')

/** Lazy preview chunks; hosts render them behind their own Suspense. */
export const LazyPreviewTopbarNav = lazy(() =>
  loadTopbarControls().then((module) => ({
    default: module.PreviewTopbarNav,
  })),
)

export const LazyPreviewTopbarSelection = lazy(() =>
  loadTopbarControls().then((module) => ({
    default: module.PreviewTopbarSelection,
  })),
)

export const LazyPreviewOverlay = lazy(() =>
  import('#app/routes/preview/preview-overlay.jsx').then((module) => ({
    default: module.PreviewOverlay,
  })),
)
