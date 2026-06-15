import type { RefObject } from 'react'
import { useCallback, useEffect, useRef } from 'react'

const SCROLL_EDGE_THRESHOLD = 50
const MAX_SCROLL_SPEED = 15

/**
 * Auto-scroll the tree container while dragging near its top/bottom edges.
 * `isActive` keeps the rAF loop running only while a drag is in progress.
 */
export function useTreeAutoScroll(
  treeRef: RefObject<HTMLDivElement | null>,
  isActive: () => boolean,
) {
  const scrollAnimationRef = useRef<number | null>(null)

  const clearScrollAnimation = useCallback(() => {
    if (scrollAnimationRef.current) {
      cancelAnimationFrame(scrollAnimationRef.current)
      scrollAnimationRef.current = null
    }
  }, [])

  useEffect(() => clearScrollAnimation, [clearScrollAnimation])

  const handleAutoScroll = useCallback(
    (clientY: number) => {
      if (!treeRef.current) return

      const rect = treeRef.current.getBoundingClientRect()
      const distanceFromTop = clientY - rect.top
      const distanceFromBottom = rect.bottom - clientY

      let scrollSpeed = 0
      if (distanceFromTop < SCROLL_EDGE_THRESHOLD) {
        const intensity = 1 - distanceFromTop / SCROLL_EDGE_THRESHOLD
        scrollSpeed = -MAX_SCROLL_SPEED * intensity * intensity
      } else if (distanceFromBottom < SCROLL_EDGE_THRESHOLD) {
        const intensity = 1 - distanceFromBottom / SCROLL_EDGE_THRESHOLD
        scrollSpeed = MAX_SCROLL_SPEED * intensity * intensity
      }

      if (scrollSpeed === 0) {
        clearScrollAnimation()
        return
      }

      const scroll = () => {
        if (!treeRef.current) return
        const currentScroll = treeRef.current.scrollTop
        const maxScroll =
          treeRef.current.scrollHeight - treeRef.current.clientHeight
        treeRef.current.scrollTop = Math.max(
          0,
          Math.min(maxScroll, currentScroll + scrollSpeed),
        )
        if (isActive()) {
          scrollAnimationRef.current = requestAnimationFrame(scroll)
        }
      }

      if (!scrollAnimationRef.current) {
        scrollAnimationRef.current = requestAnimationFrame(scroll)
      }
    },
    [treeRef, clearScrollAnimation, isActive],
  )

  return { handleAutoScroll, clearScrollAnimation }
}
