import { type RefObject, useEffect, useRef } from 'react'

import type { Virtualizer } from '@tanstack/react-virtual'

interface UseScrollToSelectionOptions {
  controlledSelectedId?: string | null
  /** Tracks selections originating from inside the tree (clicks), to skip scroll. */
  internalSelectionRef: RefObject<string | null>
  getNodeIndex: (nodeId: string) => number
  getAncestorIds: (nodeId: string) => string[]
  expandAncestors: (ids: string[]) => void
  virtualizer: Virtualizer<HTMLDivElement, Element>
  setFocusedId: (id: string | null) => void
}

/**
 * Scroll to (and focus) the selected node when a controlled selection arrives
 * from the parent. Internal clicks are skipped; offscreen nodes expand their
 * ancestors first, then scroll on the next render.
 */
export function useScrollToSelection({
  controlledSelectedId,
  internalSelectionRef,
  getNodeIndex,
  getAncestorIds,
  expandAncestors,
  virtualizer,
  setFocusedId,
}: UseScrollToSelectionOptions) {
  const lastScrolledToIdRef = useRef<string | null>(null)
  const initialScrollDoneRef = useRef(false)

  useEffect(() => {
    if (
      controlledSelectedId &&
      controlledSelectedId !== lastScrolledToIdRef.current
    ) {
      const wasInternalSelection =
        internalSelectionRef.current === controlledSelectedId

      internalSelectionRef.current = null

      if (wasInternalSelection) {
        lastScrolledToIdRef.current = controlledSelectedId
        return
      }

      const index = getNodeIndex(controlledSelectedId)

      if (index === -1) {
        const ancestors = getAncestorIds(controlledSelectedId)
        if (ancestors.length > 0) {
          expandAncestors(ancestors)
        }
        return
      }

      lastScrolledToIdRef.current = controlledSelectedId
      requestAnimationFrame(() => {
        virtualizer.scrollToIndex(index, {
          align: 'center',
          behavior: 'auto',
        })
      })

      if (!initialScrollDoneRef.current) {
        setFocusedId(controlledSelectedId)
        initialScrollDoneRef.current = true
      }
    }
  }, [
    controlledSelectedId,
    internalSelectionRef,
    getNodeIndex,
    getAncestorIds,
    expandAncestors,
    virtualizer,
    setFocusedId,
  ])
}
