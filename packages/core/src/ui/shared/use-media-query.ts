import { useCallback, useSyncExternalStore } from 'react'

/** Whether the viewport matches `query`; false during server rendering and hydration. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const controller = new AbortController()
      window.matchMedia(query).addEventListener('change', onChange, {
        signal: controller.signal,
      })
      return () => controller.abort()
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}
