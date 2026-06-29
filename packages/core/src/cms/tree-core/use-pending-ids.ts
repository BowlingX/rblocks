import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react'

export function usePendingIds() {
  const idsRef = useRef(new Set<string>())
  const listenersRef = useRef(new Set<() => void>())

  const notify = useCallback(() => {
    for (const listener of listenersRef.current) listener()
  }, [])

  const subscribe = useCallback((listener: () => void) => {
    listenersRef.current.add(listener)
    return () => listenersRef.current.delete(listener)
  }, [])

  const snapshot = useSyncExternalStore(subscribe, () => idsRef.current)

  const add = useCallback(
    (id: string) => {
      if (idsRef.current.has(id)) return
      idsRef.current = new Set(idsRef.current).add(id)
      notify()
    },
    [notify],
  )

  const remove = useCallback(
    (id: string) => {
      const next = new Set(idsRef.current)
      next.delete(id)
      idsRef.current = next
      notify()
    },
    [notify],
  )

  return useMemo(
    () => ({ ids: snapshot, add, remove }),
    [snapshot, add, remove],
  )
}
