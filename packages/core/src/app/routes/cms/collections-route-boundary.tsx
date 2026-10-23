'use client'

import { Suspense } from 'react'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { CollectionsSkeleton } from '#cms/collections/collections-skeleton.jsx'

import { LazyCollectionsRoute } from './lazy.js'

/** The CMS behind its own boundary, so entering it shows a skeleton instead of holding the previous route. */
export function CollectionsRouteBoundary() {
  const { collections } = useWorkspaceConfig()
  return (
    <Suspense
      fallback={
        <CollectionsSkeleton
          collections={Object.keys(collections ?? {}).length}
        />
      }
    >
      <LazyCollectionsRoute />
    </Suspense>
  )
}
