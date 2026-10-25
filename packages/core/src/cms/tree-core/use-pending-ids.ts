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

  const remove = useCallback(
    (id: string) => {
      const next = new Set(idsRef.current)
      next.delete(id)
      idsRef.current = next
      notify()
    },
    [notify],
  )

  /** Marks `id` pending until the operation handed to the returned function settles; null while an earlier operation on it still runs. */
  const track = useCallback(
    (id: string, onFailure: () => void) => {
      if (idsRef.current.has(id)) return null
      idsRef.current = new Set(idsRef.current).add(id)
      notify()
      return <T>(operation: Promise<T>) => {
        void operation.then(
          () => remove(id),
          () => {
            remove(id)
            onFailure()
          },
        )
        return operation
      }
    },
    [notify, remove],
  )

  return useMemo(() => ({ ids: snapshot, track }), [snapshot, track])
}
