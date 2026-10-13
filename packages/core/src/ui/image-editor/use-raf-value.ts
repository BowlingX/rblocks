'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useFrameQueue } from '#utils/use-frame-queue.js'

/**
 * Coalesces writes to one per animation frame, so a pointer stream at device
 * rate still commits at most once per paint.
 */
export function useRafValue<T>(commit: ((value: T) => void) | undefined) {
  const [pending, setPending] = useState<T | null>(null)
  const lastRef = useRef<T | null>(null)
  const commitRef = useRef(commit)

  useEffect(() => {
    commitRef.current = commit
  }, [commit])

  const apply = useCallback((next: T | null) => {
    if (next !== null) {
      lastRef.current = next
      setPending(next)
      commitRef.current?.(next)
    }
    return lastRef.current
  }, [])
  const { take, schedule } = useFrameQueue(apply)

  const flush = useCallback(() => apply(take()), [apply, take])

  const clear = useCallback(() => {
    lastRef.current = null
    setPending(null)
  }, [])

  const discard = useCallback(() => {
    take()
    clear()
  }, [clear, take])

  return { pending, schedule, flush, discard, clear }
}
