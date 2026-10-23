'use client'

import { lazy } from 'react'

const loadCollectionsRoute = () =>
  import('#app/routes/cms/collections-route.jsx')

export const LazyCollectionsRoute = lazy(() =>
  loadCollectionsRoute().then((module) => ({
    default: module.CollectionsRoute,
  })),
)

/** Starts loading the CMS, e.g. once the pointer reaches its tab. */
export function preloadCollectionsRoute() {
  void loadCollectionsRoute()
}
