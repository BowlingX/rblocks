import { useCallback, useRef } from 'react'

/**
 * Keeps the latest scheduled value and hands it to `onFrame` on the next
 * animation frame; `take` cancels that frame and returns the value instead.
 */
export function useFrameQueue<T>(onFrame: (value: T | null) => void) {
  const rafRef = useRef<number | null>(null)
  const pendingRef = useRef<T | null>(null)

  const take = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    const value = pendingRef.current
    pendingRef.current = null
    return value
  }, [])

  const schedule = useCallback(
    (value: T) => {
      pendingRef.current = value
      rafRef.current ??= requestAnimationFrame(() => {
        rafRef.current = null
        onFrame(take())
      })
    },
    [onFrame, take],
  )

  return { take, schedule }
}
