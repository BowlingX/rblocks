import { useSyncExternalStore } from 'react'

function subscribeToResize(onChange: () => void) {
  const controller = new AbortController()
  window.addEventListener('resize', onChange, { signal: controller.signal })
  return () => controller.abort()
}

/** A primitive derived from the window width, re-rendering only when it changes; `serverValue` during server rendering and hydration. */
export function useWindowWidth<T>(
  select: (width: number) => T,
  serverValue: T,
) {
  return useSyncExternalStore(
    subscribeToResize,
    () => select(window.innerWidth),
    () => serverValue,
  )
}
