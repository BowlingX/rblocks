import { type RefObject, useEffect, useState } from 'react'

export interface Size {
  width: number
  height: number
}

export function useContainerSize(containerRef: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<Size | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      setSize({ width, height })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [containerRef])

  return size
}
