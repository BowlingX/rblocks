import { type RefObject, useEffect, useRef } from 'react'

import type { Virtualizer } from '@tanstack/react-virtual'

import type { TreeStoreApi } from './tree-store.js'

interface UseScrollToSelectionOptions {
  store: TreeStoreApi
  controlledSelectedId?: string | null
  /** Tracks selections originating from inside the tree (clicks), to skip scroll. */
  internalSelectionRef: RefObject<string | null>
  getNodeIndex: (nodeId: string) => number
  getAncestorIds: (nodeId: string) => string[]
  virtualizer: Virtualizer<HTMLDivElement, Element>
}

/**
 * Scroll to (and focus) the selected node when a controlled selection arrives
 * from the parent. Internal clicks are skipped; offscreen nodes expand their
 * ancestors first, then scroll on the next render.
 */
export function useScrollToSelection({
  store,
  controlledSelectedId,
  internalSelectionRef,
  getNodeIndex,
  getAncestorIds,
  virtualizer,
}: UseScrollToSelectionOptions) {
  const lastScrolledToIdRef = useRef<string | null>(null)
  const initialScrollDoneRef = useRef(false)

  useEffect(() => {
    if (!controlledSelectedId) {
      if (lastScrolledToIdRef.current === null) return
      lastScrolledToIdRef.current = null
      internalSelectionRef.current = null
      return
    }
    if (controlledSelectedId !== lastScrolledToIdRef.current) {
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
          store.getState().expandAncestors(ancestors)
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
        store.getState().setFocusedId(controlledSelectedId)
        initialScrollDoneRef.current = true
      }
    }
  }, [
    controlledSelectedId,
    internalSelectionRef,
    getNodeIndex,
    getAncestorIds,
    virtualizer,
    store,
  ])
}
