import { useCallback, useEffect, useRef, useState } from 'react'

import { createGrowthGuard } from '#frame/content-height.js'

export function useContentHeight(viewportHeight: number) {
  const observerRef = useRef<ResizeObserver | null>(null)
  const [height, setHeight] = useState<number | null>(null)

  const refCallback = useCallback(
    (el: HTMLDivElement | null) => {
      observerRef.current?.disconnect()
      observerRef.current = null

      if (!el) return

      const guard = createGrowthGuard(viewportHeight)
      const observer = new ResizeObserver(([entry]) => {
        setHeight(guard.follow(entry!.contentRect.height, false))
      })
      observer.observe(el)
      observerRef.current = observer
    },
    [viewportHeight],
  )

  useEffect(() => {
    return () => observerRef.current?.disconnect()
  }, [])

  return [refCallback, height] as const
}
