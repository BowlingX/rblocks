'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Coalesces writes to one per animation frame, so a pointer stream at device
 * rate still commits at most once per paint.
 */
export function useRafValue<T>(commit: ((value: T) => void) | undefined) {
  const [pending, setPending] = useState<T | null>(null)
  const rafRef = useRef<number | null>(null)
  const pendingRef = useRef<T | null>(null)
  const lastRef = useRef<T | null>(null)
  const commitRef = useRef(commit)

  useEffect(() => {
    commitRef.current = commit
  }, [commit])

  const take = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    const next = pendingRef.current
    pendingRef.current = null
    return next
  }, [])

  const flush = useCallback(() => {
    const next = take()
    if (next !== null) {
      lastRef.current = next
      setPending(next)
      commitRef.current?.(next)
    }
    return lastRef.current
  }, [take])

  const schedule = useCallback(
    (next: T) => {
      pendingRef.current = next
      rafRef.current ??= requestAnimationFrame(() => {
        rafRef.current = null
        flush()
      })
    },
    [flush],
  )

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
