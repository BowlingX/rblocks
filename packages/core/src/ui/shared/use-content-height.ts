import { useCallback, useEffect, useRef, useState } from 'react'

export function useContentHeight() {
  const observerRef = useRef<ResizeObserver | null>(null)
  const [height, setHeight] = useState<number | null>(null)

  const refCallback = useCallback((el: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null

    if (!el) return

    const observer = new ResizeObserver(([entry]) => {
      setHeight(entry!.contentRect.height)
    })
    observer.observe(el)
    observerRef.current = observer
  }, [])

  useEffect(() => {
    return () => observerRef.current?.disconnect()
  }, [])

  return [refCallback, height] as const
}
