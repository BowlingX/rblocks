'use client'

import { useCallback, useState } from 'react'

/** The highlighted one of `count` options, the first again when `session` changes. */
export function useHighlight(count: number, session: string) {
  const [highlight, setHighlight] = useState({ session, index: 0 })
  const index = highlight.session === session ? highlight.index : 0
  const activeIndex = Math.min(index, Math.max(count - 1, 0))
  const highlightAt = useCallback(
    (next: number) =>
      setHighlight((prev) =>
        prev.session === session && prev.index === next
          ? prev
          : { session, index: next },
      ),
    [session],
  )
  /** Goes around at both ends. */
  const highlightBy = useCallback(
    (delta: number) => {
      if (count > 0) highlightAt((activeIndex + delta + count) % count)
    },
    [activeIndex, count, highlightAt],
  )
  return { activeIndex, highlightAt, highlightBy }
}
