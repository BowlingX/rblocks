'use client'

import { useEffect, useRef } from 'react'

import { scheduleAfterDomUpdate } from './schedule-after-dom-update.js'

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
      pendingRef.current = {
        resource,
        cancel: scheduleAfterDomUpdate(() => resource.destroy()),
      }
    }
  }, [resource])
}
