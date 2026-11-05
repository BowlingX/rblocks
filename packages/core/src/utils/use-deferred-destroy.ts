'use client'

import { useEffect, useRef } from 'react'

const DESTROY_DELAY = 10

export function destroyLater(resource: { destroy(): void }) {
  const timer = setTimeout(() => resource.destroy(), DESTROY_DELAY)
  return () => clearTimeout(timer)
}

export function useDeferredDestroy(resource: { destroy(): void } | null) {
  const pendingRef = useRef<{ resource: object; cancel: () => void } | null>(
    null,
  )
  useEffect(() => {
    if (!resource) return
    if (pendingRef.current?.resource === resource) {
      pendingRef.current.cancel()
      pendingRef.current = null
    }
    return () => {
      pendingRef.current = { resource, cancel: destroyLater(resource) }
    }
  }, [resource])
}
