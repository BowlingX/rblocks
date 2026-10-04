import { useCallback, useEffect, useRef } from 'react'

/** A single pending timer: `schedule` replaces it, `cancel` and unmount clear it. */
export function useTimeout() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancel = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }, [])

  const schedule = useCallback(
    (callback: () => void, delay: number) => {
      cancel()
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        callback()
      }, delay)
    },
    [cancel],
  )

  useEffect(() => cancel, [cancel])

  return { schedule, cancel }
}
