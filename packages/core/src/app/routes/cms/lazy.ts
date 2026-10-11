'use client'

import { lazy } from 'react'

export const LazyCollectionsRoute = lazy(() =>
  import('#app/routes/cms/collections-route.jsx').then((module) => ({
    default: module.CollectionsRoute,
  })),
)
